"""Line drawings from 3D models: hidden lines removed, pale fills, and signs such as arrows on top.

A scene is a list of Things, each a Manifold solid with a style. `draw` looks at them from one side, without perspective,
and returns a Drawing: an SVG whose units are millimetres on the page. What a step adds is drawn darker and tinted,
what was there before is grey. So a step reads the same in black and white."""
import base64
from dataclasses import dataclass, field
import hashlib
from io import BytesIO
from math import cos, hypot, pi, sin
from pathlib import Path
import pickle

import numpy as np
from PIL import Image

INK, GREY, PAPER, ACCENT = '#1f2a26', '#9aa09b', '#ffffff', '#c8551b'
CACHE = Path(__file__).resolve().parents[3] / 'build' / 'guide' / 'cache'
PLAIN_ONLY = False   # the check needs the words, not the pictures
DOTS = 14            # pixels for each millimetre on the page, before they're halved


@dataclass
class Style:
    fill: tuple      # the brightest tone, 0 to 255
    line: str = INK
    outline: float = 0.42      # mm on the page
    inner: float = 0.2
    dark: float = 0.74         # the darkest tone, as a part of the brightest


OLD = Style((246, 246, 242), '#8d948f', 0.24, 0.13, 0.86)
NEW = Style((255, 205, 160), INK, 0.5, 0.22, 0.72)
PLAIN = Style((252, 251, 247), INK, 0.38, 0.18, 0.8)
MID = Style((214, 219, 214), INK, 0.38, 0.18, 0.78)
DARK = Style((158, 166, 162), INK, 0.38, 0.18, 0.72)
WARM = Style((240, 208, 176), INK, 0.38, 0.18, 0.78)
GHOST = Style((255, 255, 255), '#b9bfba', 0.2, 0.0, 0.97)


@dataclass
class Thing:
    solid: object
    style: Style = field(default_factory=lambda: PLAIN)
    crease: float = 25.0       # degrees between two faces that make a line


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


class Camera:
    def __init__(self, toward, up=(0, 0, 1)):
        """toward: from the scene to the eye."""
        self.n = unit(toward)
        self.r = unit(np.cross(up, self.n))
        self.u = np.cross(self.n, self.r)
        self.m = np.stack([self.r, self.u, self.n])

    def __call__(self, points):
        return np.atleast_2d(np.asarray(points, float)) @ self.m.T


TABLE = Camera((-0.26, -0.62, 1.0))                  # it lies on its back, the cable side towards you
WALL = Camera((-0.55, 0.30, 1.0), up=(0, 1, 0))      # it hangs on the wall
BACKSIDE = Camera((0.26, -0.62, -1.0), up=(0, 0, -1))
TOP = Camera((0, -1e-6, 1.0), up=(0, 1, 0))


def triangles(solid):
    m = solid.to_mesh()
    return np.asarray(m.vert_properties, float)[:, :3], np.asarray(m.tri_verts, np.int64)


def edges_of(v, f, n, crease, facing):
    """The lines worth drawing: creases, and where the surface turns away from the eye."""
    # Vertices at one place count as one
    key = np.round(v, 4)
    _, same = np.unique(key, axis=0, return_inverse=True)
    g = same.reshape(-1)[f]
    e = np.concatenate([g[:, [0, 1]], g[:, [1, 2]], g[:, [2, 0]]])
    w = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    t = np.tile(np.arange(len(f)), 3)
    lo, hi = e.min(1), e.max(1)
    order = np.lexsort((t, hi, lo))
    lo, hi, t, w = lo[order], hi[order], t[order], w[order]
    pair = (lo[:-1] == lo[1:]) & (hi[:-1] == hi[1:])
    i = np.nonzero(pair)[0]
    a, b = t[i], t[i + 1]
    sharp = (n[a] * n[b]).sum(1) < cos(crease * pi / 180)
    turns = facing[a] != facing[b]
    seen = facing[a] | facing[b]
    keep = (sharp | turns) & seen
    return v[w[i[keep], 0]], v[w[i[keep], 1]]


def fill_triangles(p, tone, ident, w, h):
    """A depth buffer. p: n x 3 x (x, y, depth), y down, depth grows towards the eye."""
    z = np.full((h, w), -np.inf)
    who = np.full((h, w), -1, np.int32)
    col = np.zeros((h, w), np.float32)
    x0 = np.clip(np.floor(p[:, :, 0].min(1) - .5).astype(int), 0, w)
    x1 = np.clip(np.ceil(p[:, :, 0].max(1) + .5).astype(int), 0, w)
    y0 = np.clip(np.floor(p[:, :, 1].min(1) - .5).astype(int), 0, h)
    y1 = np.clip(np.ceil(p[:, :, 1].max(1) + .5).astype(int), 0, h)
    e1, e2 = p[:, 1, :2] - p[:, 0, :2], p[:, 2, :2] - p[:, 0, :2]
    det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
    good = (np.abs(det) > 1e-9) & (x1 > x0) & (y1 > y0)
    for k in np.nonzero(good)[0]:
        xs, ys = np.arange(x0[k], x1[k]) + .5, np.arange(y0[k], y1[k])[:, None] + .5
        dx, dy = xs - p[k, 0, 0], ys - p[k, 0, 1]
        s = (dx * e2[k, 1] - dy * e2[k, 0]) / det[k]
        t = (dy * e1[k, 0] - dx * e1[k, 1]) / det[k]
        inside = (s >= -1e-6) & (t >= -1e-6) & (s + t <= 1 + 1e-6)
        if not inside.any():
            continue
        depth = p[k, 0, 2] + s * (p[k, 1, 2] - p[k, 0, 2]) + t * (p[k, 2, 2] - p[k, 0, 2])
        win = (slice(y0[k], y1[k]), slice(x0[k], x1[k]))
        nearer = inside & (depth > z[win])
        z[win] = np.where(nearer, depth, z[win])
        who[win] = np.where(nearer, ident[k], who[win])
        col[win] = np.where(nearer, tone[k], col[win])
    return z, who, col


class Drawing:
    """SVG in page millimetres. `at` puts a point of the model on the page."""

    def __init__(self, camera, w, h, scale, origin, body='', words=''):
        self.camera, self.w, self.h, self.scale, self.origin = camera, w, h, scale, origin
        self.body, self.words = [body], words

    def at(self, x, y=None, z=None):
        c = self.camera((x, y, z) if y is not None else x)[0]
        return (c[0] - self.origin[0]) * self.scale, (self.origin[1] - c[1]) * self.scale

    def add(self, text):
        self.body.append(text)
        return self

    def path(self, points, colour=INK, width=0.4, close=False, fill='none', dash='', extra=''):
        d = 'M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in points) + (' Z' if close else '')
        dash = f' stroke-dasharray="{dash}"' if dash else ''
        return self.add(f'<path d="{d}" fill="{fill}" stroke="{colour}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"{dash}{extra}/>')

    def arrow(self, a, b, bend=0.0, width=2.0, colour=ACCENT):
        """A thick arrow between two page points, with a white edge so that it stands out on anything."""
        (ax, ay), (bx, by) = a, b
        n = 24
        mx, my = (ax + bx) / 2 - (by - ay) * bend, (ay + by) / 2 + (bx - ax) * bend
        pts = [((1 - t) ** 2 * ax + 2 * t * (1 - t) * mx + t * t * bx, (1 - t) ** 2 * ay + 2 * t * (1 - t) * my + t * t * by) for t in (i / n for i in range(n + 1))]
        head = width * 2.1
        dx, dy = bx - pts[-4][0], by - pts[-4][1]
        size = hypot(dx, dy) or 1
        dx, dy = dx / size, dy / size
        cut = [q for q in pts if hypot(q[0] - bx, q[1] - by) > head * .8] or [a]
        cut.append((bx - dx * head * .75, by - dy * head * .75))
        tip = [(bx, by), (bx - dx * head - dy * head * .62, by - dy * head + dx * head * .62), (bx - dx * head + dy * head * .62, by - dy * head - dx * head * .62)]
        self.path(cut, '#fff', width + 1.1)
        self.path(tip, '#fff', 1.1, True, '#fff')
        self.path(cut, colour, width, extra=' stroke-linecap="butt"')
        return self.path(tip, colour, .2, True, colour)

    def arrow3(self, a, b, **more):
        return self.arrow(self.at(*a), self.at(*b), **more)

    def text(self, x, y, words, size=3.9, bold=True, anchor='middle', colour=INK, halo=True):
        edge = f' stroke="#fff" stroke-width="{size * .28:.2f}" stroke-linejoin="round" paint-order="stroke"' if halo else ''
        weight = 750 if bold else 550
        return self.add(f'<text x="{x:.2f}" y="{y:.2f}" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}" fill="{colour}"{edge}>{words}</text>')

    def note(self, to, at, words, size=3.7, anchor=None, dot=True):
        """A thin line from a point of the drawing to words beside it."""
        (x, y), (tx, ty) = to, at
        lines = words.split('\n')
        anchor = anchor or ('start' if tx > x + 1 else 'end' if tx < x - 1 else 'middle')
        self.path([(x, y), (tx, ty)], '#fff', .9)
        self.path([(x, y), (tx, ty)], INK, .28)
        if dot:
            self.add(f'<circle cx="{x:.2f}" cy="{y:.2f}" r=".7" fill="{INK}" stroke="#fff" stroke-width=".25"/>')
        gap = {'start': 1.2, 'end': -1.2}.get(anchor, 0)
        down = size * .35 if gap else (size if ty > y else -size * .4)
        down -= (len(lines) - 1) * size * (.58 if gap else (1.15 if ty < y else 0))
        for k, line in enumerate(lines):
            self.text(tx + gap, ty + down + k * size * 1.15, line, size, anchor=anchor)
        return self

    def badge(self, x, y, number, r=3.1):
        """A part's number, as in the list of parts."""
        self.add(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r}" fill="{INK}" stroke="#fff" stroke-width=".6"/>')
        return self.text(x, y + r * .42, str(number), r * 1.2, colour='#fff', halo=False)

    def lens(self, other, centre, at, r=17, tail=None):
        """`other`, a closer drawing, in a circle at `at`, tied to `centre` of this one."""
        cx, cy = at
        x, y = centre
        small = tail or r / 5
        k = f'c{hashlib.md5(repr((self.w, at, r, len(self.body), other.body[:1])).encode()).hexdigest()[:8]}'
        d = hypot(cx - x, cy - y) or 1
        ux, uy = (cx - x) / d, (cy - y) / d
        for s in (-1, 1):
            self.path([(x + ux * small * .2 - s * uy * small, y + uy * small * .2 + s * ux * small), (cx - s * uy * r, cy + s * ux * r)], INK, .22)
        self.add(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{small:.2f}" fill="none" stroke="{INK}" stroke-width=".45"/>')
        self.add(f'<clipPath id="{k}"><circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r}"/></clipPath><circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r}" fill="#fff"/>')
        self.add(f'<g clip-path="url(#{k})"><g transform="translate({cx - other.w / 2:.2f} {cy - other.h / 2:.2f})">{"".join(other.body)}</g></g>')
        return self.add(f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r}" fill="none" stroke="{INK}" stroke-width=".6"/>')

    def wrong(self, x0=None, y0=None, x1=None, y1=None):
        """Crossed out."""
        x0, y0, x1, y1 = (0, 0, self.w, self.h) if x0 is None else (x0, y0, x1, y1)
        for a, b in (((x0, y0), (x1, y1)), ((x0, y1), (x1, y0))):
            self.path([a, b], '#fff', 2.0)
            self.path([a, b], ACCENT, 1.1)
        return self

    def tick(self, x, y, size=5):
        self.path([(x, y), (x + size * .35, y + size * .4), (x + size, y - size * .5)], '#fff', 2.0)
        return self.path([(x, y), (x + size * .35, y + size * .4), (x + size, y - size * .5)], INK, 1.1)

    def grow(self, left=0.0, top=0.0, right=0.0, bottom=0.0):
        """More room round the drawing, for words."""
        self.body = [f'<g transform="translate({left} {top})">', *self.body, '</g>']
        self.w += left + right
        self.h += top + bottom
        ox, oy = self.origin
        self.origin = (ox - left / self.scale, oy + top / self.scale)
        return self

    def svg(self, name='', width=None):
        label = f' role="img" aria-label="{name}"' if name else ''
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w:.2f} {self.h:.2f}" '
                f'style="width:{width or round(self.w, 2)}mm"{label}>' + ''.join(self.body) + '</svg>')


def draw(things, camera=TABLE, width=None, height=None, scale=None, margin=1.0, window=None):
    """Draw it `width` or `height` mm big on the page, or `scale` page mm for each mm of the model.

    window: (x, y, z, w, h): only this much of the page round one point."""
    things = [one if isinstance(one, Thing) else Thing(*one) if isinstance(one, tuple) else Thing(one) for one in things]
    meshes = [triangles(t.solid) for t in things]
    seen = [camera(v) for v, _ in meshes]
    everything = np.concatenate(seen)
    lo, hi = everything.min(0), everything.max(0)
    if window:
        x, y, z, w, h = window
        c = camera((x, y, z))[0]
        origin = c[0] - w / 2 / scale, c[1] + h / 2 / scale
    else:
        if scale is None:
            fits = [(width - 2 * margin) / (hi[0] - lo[0])] if width else []
            fits += [(height - 2 * margin) / (hi[1] - lo[1])] if height else []
            scale = min(fits)
        origin = lo[0] - margin / scale, hi[1] + margin / scale
        w, h = (hi[0] - lo[0]) * scale + 2 * margin, (hi[1] - lo[1]) * scale + 2 * margin
    if PLAIN_ONLY:
        return Drawing(camera, w, h, scale, origin)
    mark = hashlib.sha256(pickle.dumps((3, DOTS, camera.m.round(9).tolist(), w, h, scale, tuple(origin))))
    for t, (v, f) in zip(things, meshes):
        mark.update(np.round(v, 5).tobytes() + f.tobytes() + repr((t.style, t.crease)).encode())
    kept = CACHE / f'{mark.hexdigest()[:24]}.svg'
    if kept.exists():
        return Drawing(camera, w, h, scale, origin, kept.read_text(encoding='utf-8'))

    k = scale * DOTS
    W, H = int(np.ceil(w * DOTS)), int(np.ceil(h * DOTS))
    light = unit((-0.35, 0.55, 1.0))                      # in the eye's own axes: from the top left
    tris, tone, ident, lines = [], [], [], []
    for i, (t, (v, f), s) in enumerate(zip(things, meshes, seen)):
        p = np.stack([(s[:, 0] - origin[0]) * k, (origin[1] - s[:, 1]) * k, s[:, 2] * k], 1)
        a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
        n = np.cross(b - a, c - a)
        size = np.linalg.norm(n, axis=1, keepdims=True)
        n = n / np.where(size > 0, size, 1)
        facing = n @ camera.n > 1e-6
        eye = n @ camera.m.T
        shade = np.clip(eye @ light, 0, 1)
        tris.append(p[f[facing]])
        tone.append(shade[facing])
        ident.append(np.full(facing.sum(), i))
        e0, e1 = edges_of(v, f, n, t.crease, facing)
        if len(e0):
            q = [np.stack([(camera(e)[:, 0] - origin[0]) * k, (origin[1] - camera(e)[:, 1]) * k, camera(e)[:, 2] * k], 1) for e in (e0, e1)]
            lines.append((i, *q))
    z, who, col = fill_triangles(np.concatenate(tris), np.concatenate(tone), np.concatenate(ident), W, H)

    fills = np.array([(*t.style.fill, t.style.dark) for t in things])
    img = np.zeros((H, W, 4), np.float32)
    on = who >= 0
    at = fills[who[on]]
    bright = at[:, 3] + (1 - at[:, 3]) * np.clip(col[on] * 1.12, 0, 1)
    img[on, :3], img[on, 3] = at[:, :3] * bright[:, None], 1.0
    img = img[:H // 2 * 2, :W // 2 * 2]
    small = sum(np.where(img[a::2, b::2, 3:] > 0, img[a::2, b::2] * np.array([1, 1, 1, 255.]), 0) for a in (0, 1) for b in (0, 1)) / 4
    cover = np.where(small[..., 3:] > 0, small[..., 3:] / 255, 1)
    small[..., :3] /= cover
    out = BytesIO()
    Image.fromarray(np.clip(small + .5, 0, 255).astype(np.uint8), 'RGBA').quantize(96, Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(out, 'PNG', optimize=True)
    body = [f'<image href="data:image/png;base64,{base64.b64encode(out.getvalue()).decode()}" width="{small.shape[1] * 2 / DOTS:.3f}" height="{small.shape[0] * 2 / DOTS:.3f}"/>']

    far = np.pad(z, 1, constant_values=-np.inf)
    name = np.pad(who, 2, constant_values=-1)
    paths = {}
    for i, a, b in lines:
        style = things[i].style
        long = np.hypot(b[:, 0] - a[:, 0], b[:, 1] - a[:, 1])
        for p, q, size in zip(a, b, long):
            if size < .4:
                continue
            m = max(2, int(size / 1.5) + 1)
            t = (np.arange(m) + .5) / m
            s = p + (q - p) * t[:, None]
            x, y = np.floor(s[:, 0]).astype(int), np.floor(s[:, 1]).astype(int)
            ok = (x >= 0) & (y >= 0) & (x < W) & (y < H)
            if not ok.any():
                continue
            x, y = np.clip(x, 0, W - 1), np.clip(y, 0, H - 1)
            near = s[:, 2] + 0.09 * k + 1.5
            hidden = np.minimum.reduce([far[y + 1 + dy, x + 1 + dx] for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))]) > near
            show = ok & ~hidden
            if not show.any():
                continue
            ux, uy = (q[1] - p[1]) / size, -(q[0] - p[0]) / size
            sides = [name[np.clip(np.round(s[:, 1] + d * uy).astype(int), -2, H + 1) + 2, np.clip(np.round(s[:, 0] + d * ux).astype(int), -2, W + 1) + 2] for d in (-2.2, 2.2)]
            edge = (sides[0] != i) | (sides[1] != i)
            code = np.where(show, np.where(edge, 2, 1), 0)
            starts = np.concatenate([[0], np.nonzero(np.diff(code))[0] + 1, [m]])
            for u, v_ in zip(starts[:-1], starts[1:]):
                if not code[u]:
                    continue
                if v_ - u < 3 and m > 5:
                    continue                                     # a speck
                wide = style.outline if code[u] == 2 else style.inner
                if not wide:
                    continue
                g, h_ = p + (q - p) * (u / m), p + (q - p) * (v_ / m)
                paths.setdefault((style.line, wide), []).append((g[0] / DOTS, g[1] / DOTS, h_[0] / DOTS, h_[1] / DOTS))
    for (colour, wide), segments in sorted(paths.items(), key=lambda one: one[0][1]):
        body.append(f'<path d="{joined(segments)}" fill="none" stroke="{colour}" stroke-width="{wide}" stroke-linecap="round" stroke-linejoin="round"/>')
    CACHE.mkdir(parents=True, exist_ok=True)
    kept.write_text(''.join(body), encoding='utf-8')
    return Drawing(camera, w, h, scale, origin, ''.join(body))


def joined(segments):
    """One path from many short lines: those that meet become one line, and the same one twice is left out."""
    r = lambda x, y: (round(x, 2), round(y, 2))
    left, seen = {}, set()
    for a, b, c, d in segments:
        p, q = r(a, b), r(c, d)
        if p == q or (p, q) in seen or (q, p) in seen:
            continue
        seen.add((p, q))
        left.setdefault(p, []).append(q)
        left.setdefault(q, []).append(p)
    out = []
    for start in sorted(left, key=lambda one: len(left[one]) != 1):
        while left[start]:
            run = [start]
            while left[run[-1]]:
                here = run[-1]
                there = left[here].pop()
                left[there].remove(here)
                run.append(there)
            slim = [run[0]]
            for a, b in zip(run[1:], run[2:]):
                o = slim[-1]
                if abs((a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])) > .012 * (hypot(b[0] - o[0], b[1] - o[1]) + .01):
                    slim.append(a)
            slim.append(run[-1])
            out.append('M' + ' '.join(f'{x:g} {y:g}' for x, y in slim))
    return ''.join(out)
