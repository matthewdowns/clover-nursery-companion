"""Flat pictures of the perfboard, front and back, from the lists in tools/v2_wiring.py. A changed pin changes them."""
from math import hypot

from lines import ACCENT, INK, Drawing
from models import wiring

TINT, SOFT, FAINT = '#ffcda0', '#eceeea', '#a4aaa5'
NETS, PARTS, LEADS, LINKS, WIRES = wiring.NETS, wiring.PARTS, wiring.LEADS, wiring.LINKS, wiring.WIRES
USED, FAULTS = wiring.check()
ROUTES = wiring.routes(USED)
KIND = {net: row[3] for net, row in NETS.items()}
LINE = {'5v': (1.7, '', '#d9660a'), 'gnd': (1.05, '', '#111111'), '3v3': (1.0, 'hollow', '#ffffff'), 'signal': (1.1, '3.4 1.9', '#1d5fbf')}


def cells(part):
    return PARTS[part][2] if part in PARTS else LEADS[part]


class Map(Drawing):
    """The board or a piece of it. crop: first and last column number and row number to show."""
    count = 0

    def __init__(self, width, back=False, crop=None, title=True):
        self.back, self.crop = back, crop
        Map.count += 1
        self.clip = f'piece{Map.count}'
        full = crop is None
        c0, c1, r0, r1 = crop or (0, 19, 1, 14)
        self.edge = 8.2 if full else 6.4
        bw = wiring.BOARD_W / wiring.PITCH if full else c1 - c0 + 1
        self.p = (width - 2 * self.edge) / bw
        self.c0 = (-wiring.A1_X / wiring.PITCH) if full else c0 - .5
        self.c1 = self.c0 + bw
        self.r0 = 1 - wiring.A1_Y / wiring.PITCH if full else r0 - .5
        self.r1 = self.r0 + wiring.BOARD_H / wiring.PITCH if full else r1 + .5
        head = 7.5 if title else 0
        super().__init__(None, width, (self.r1 - self.r0) * self.p + 2 * self.edge + head, self.p, (0, 0))
        self.head = head
        if title:
            self.text(self.w / 2, 5, 'BACK: the wire side' if back else 'FRONT: the parts side', 4.3)
        self.base()

    def spot(self, col, row):
        across = (self.c1 - col) if self.back else (col - self.c0)
        return self.edge + across * self.p, self.head + self.edge + (self.r1 - row) * self.p

    def of(self, name):
        return self.spot(*wiring.grid(name))

    def shown(self, name):
        c, r = wiring.grid(name)
        return self.crop is None or (self.crop[0] <= c <= self.crop[1] and self.crop[2] <= r <= self.crop[3])

    def base(self):
        ax, ay = self.spot(self.c1 if self.back else self.c0, self.r1)
        w, h = (self.c1 - self.c0) * self.p, (self.r1 - self.r0) * self.p
        full = self.crop is None
        self.add(f'<rect x="{ax:.2f}" y="{ay:.2f}" width="{w:.2f}" height="{h:.2f}" rx="{2.4 if full else 0}" fill="#fcfcf9" stroke="{INK if full else "#c9cec9"}" stroke-width="{.45 if full else .2}"/>')
        if full:
            for sx, sy in wiring.SCREWS:
                x, y = self.spot(*wiring.to_grid(wiring.BOARD_X + sx, wiring.BOARD_Y + sy))
                self.add(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{1.1 / wiring.PITCH * self.p:.2f}" fill="#fff" stroke="{INK}" stroke-width=".35"/>')
        c0, c1, r0, r1 = self.crop or (0, 19, 1, 14)
        size = min(4.2, self.p * .62)
        dots = []
        for c in range(c0, c1 + 1):
            for row, y in ((r1, ay - 1.5), (r0, ay + h + size * .95)):
                self.text(self.spot(c, row)[0], y, wiring.COLS[c], size, halo=False)
            dots += [self.spot(c, r) for r in range(r0, r1 + 1)]
        for r in range(r0, r1 + 1):
            y = self.spot(c0, r)[1] + size * .36
            for x, anchor in ((ax - 1.3, 'end'), (ax + w + 1.3, 'start')):
                self.text(x, y, str(r), size, anchor=anchor, halo=False)
        self.add('<path d="' + ''.join(f'M{x - .62:.2f} {y:.2f}a.62 .62 0 1 0 1.24 0a.62 .62 0 1 0-1.24 0' for x, y in dots) + '" fill="#fff" stroke="#c2c6c0" stroke-width=".2"/>')

    def part(self, name, new=False):
        """Its body and legs on the front, or a pale shadow of it."""
        if self.back:
            return self
        (x0, x1, y0, y1), _, pins = PARTS[name]
        if self.crop:                                # only as much of it as the piece shows
            (u0, v0), (u1, v1) = self.spot(self.c0, self.r1), self.spot(self.c1, self.r0)
            self.add(f'<clipPath id="{self.clip}"><rect x="{u0:.2f}" y="{v0:.2f}" width="{u1 - u0:.2f}" height="{v1 - v0:.2f}"/></clipPath><g clip-path="url(#{self.clip})">')
        (ax, ay), (bx, by) = self.spot(*wiring.to_grid(x0, y1)), self.spot(*wiring.to_grid(x1, y0))
        colour, width = (INK, .5) if new else (FAINT, .25)
        for h in pins:
            x, y = self.of(h)
            self.path([(min(max(x, ax), bx), min(max(y, ay), by)), (x, y)], colour, .6 if new else .35)
        rx = 1.0 if name != 'Fuse' else 3
        self.add(f'<rect x="{ax:.2f}" y="{ay:.2f}" width="{bx - ax:.2f}" height="{by - ay:.2f}" rx="{rx}" fill="{TINT if new else "#f3f4f0"}" fill-opacity=".93" stroke="{colour}" stroke-width="{width}"/>')
        if name == '74AHCT14':
            m = (ay + by) / 2
            self.add(f'<path d="M{ax:.2f} {m - 1.5:.2f}a1.5 1.5 0 0 1 0 3z" fill="#fff" stroke="{colour}" stroke-width="{width}"/>')
        if name == '100 uF':
            self.add(f'<rect x="{bx - 2.6:.2f}" y="{ay:.2f}" width="2.2" height="{by - ay:.2f}" fill="{INK if new else "#c9cdc8"}"/>')
        if name == 'XIAO':
            (jx, jy), (kx, ky) = self.spot(*wiring.to_grid(-4.5, 51.6)), self.spot(*wiring.to_grid(4.5, 44.25))
            self.add(f'<rect x="{jx:.2f}" y="{jy:.2f}" width="{kx - jx:.2f}" height="{ky - jy:.2f}" rx="1.4" fill="#fff" stroke="{colour}" stroke-width="{width}"/>')
        if self.crop:
            self.add('</g>')
        return self

    def pad(self, name, state='new', label=None):
        """state: new (bold, tinted), done (pale, with its name) or only (a dot)."""
        if not self.shown(name):
            return self
        x, y = self.of(name)
        r = min(3.0, self.p * .43)
        fill, ink, edge, wide = {'new': (TINT, INK, INK, .45), 'done': ('#fff', '#7c837e', FAINT, .22), 'plain': ('#fff', INK, INK, .3)}[state]
        self.add(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" fill="{fill}" stroke="{edge}" stroke-width="{wide}"/>')
        return self.text(x, y + r * .35, name if label is None else label, r * (.92 if len(label or name) > 2 else 1.05), colour=ink, halo=False)

    def pads(self, names, state='new'):
        for one in names:
            self.pad(one, state)
        return self

    def names(self, *parts, new=()):
        """Words on the parts, for the whole front."""
        words = {'XIAO': (0, 57.6, 'XIAO', 0), 'Fuse': (-15.24, 57.2, 'fuse', -90), '100k': (15.24, 49.0, '100 kΩ', 0), '47k': (16.5, 51.55, '47 kΩ', 0),
                 '100 nF, small': (19.4, 54.15, '100 nF', 0), '10k': (-12.7, 69.35, '10 kΩ', 0), '330': (5.08, 69.35, '330 Ω', 0), '100 uF': (15.6, 62, '100 µF', -90),
                 '74AHCT14': (.6, 75.7, '74AHCT14', 0), '100 nF': (-15.6, 77.4, '100 nF', -90)}
        for one in parts:
            x, y, say, turn = words[one]
            px, py = self.spot(*wiring.to_grid(x, y))
            size = 3.0 if one in ('100k', '47k', '10k', '330', '100 nF', '100 nF, small') else 4.0
            self.add(f'<g transform="rotate({turn} {px:.2f} {py:.2f})">')
            self.text(px, py, say, size, colour=INK if one in new else '#6d746f')
            self.add('</g>')
        return self

    # ---- the back
    def link(self, n, new=True):
        points = [self.of(h) for h in LINKS[n][0].split()]
        if new:
            self.path(points, INK, 2.5)
            self.path(points, '#d9dcd8', 1.7)
        else:
            self.path(points, '#c6cbc6', 1.0)
        return self

    def wire(self, n, new=True):
        a = WIRES[n][0]
        points = [self.spot(*q) for q in ROUTES[n]]
        if new:
            width, dash, colour = LINE[KIND[USED[a][2]]]
            self.path(points, '#fff', width + 1.4)
            if dash == 'hollow':                     # a white wire: white between two black edges
                dash = ''
                self.path(points, INK, width + .7)
            self.path(points, colour, width, dash=dash)
        else:
            self.path(points, '#ccd0cb', .7)
        return self

    def tags(self, links, wires):
        """A letter beside each link and a number on each wire, where there's room."""
        pads = [self.of(h) for h in USED if self.shown(h)]
        placed = []
        for n in links:
            (ax, ay), (bx, by) = [self.of(h) for h in LINKS[n][0].split()[:2]]
            mx, my = (ax + bx) / 2, (ay + by) / 2
            across = abs(ax - bx) > .1
            if hypot(ax - bx, ay - by) > 1.5 * self.p:
                spots = [(mx, my)]
            else:
                spots = [(mx, my + s * self.p * .62) if across else (mx + s * self.p * .62, my) for s in (1, -1)]
            x, y = max(spots, key=lambda q: min(hypot(q[0] - u, q[1] - v) for u, v in pads + placed))
            placed.append((x, y))
            self.add(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="2.2" fill="#fff" stroke="{INK}" stroke-width=".4"/>')
            self.text(x, y + 1.05, wiring.letter(n), 3.4, halo=False)
        lines = {n: [self.spot(*q) for q in ROUTES[n]] for n in wires}
        for n in sorted(wires, key=lambda n: len(ROUTES[n])):
            def room(q):
                near = min([hypot(q[0] - x, q[1] - y) for x, y in pads + placed + placed] + [20])
                others = min([abs(q[0] - x) + abs(q[1] - y) for k in wires if k != n for x, y in lines[k]] + [6])
                return min(near, self.p) * 2 + min(others, 5)
            x, y = max(lines[n][2:-2] or lines[n], key=room)
            placed.append((x, y))
            kind = KIND[USED[WIRES[n][0]][2]]
            colour = INK if kind == '3v3' else LINE[kind][2]
            self.add(f'<rect x="{x - 3:.2f}" y="{y - 2.4:.2f}" width="6" height="4.8" rx="1.3" fill="#fff" stroke="{colour}" stroke-width=".5"/>')
            self.text(x, y + 1.35, str(n + 1), 3.9, halo=False)
        return self


def front(width, new=(), done=(), crop=None, title=True, words=True):
    """The front with some parts new and some there already."""
    m = Map(width, crop=crop, title=title)
    for one in done:
        m.part(one)
    for one in new:
        m.part(one, True)
    if words and crop is None:
        m.names(*done, *new, new=new)
    for one in done:
        m.pads(cells(one), 'done')
    for one in new:
        m.pads(cells(one))
    return m


def back(width, links=(), wires=(), done_links=(), done_wires=(), title=True, crop=None):
    m = Map(width, back=True, title=title, crop=crop)
    if crop:                                         # what lies outside the piece stays off the page
        (u0, v0), (u1, v1) = m.spot(m.c1, m.r1), m.spot(m.c0, m.r0)
        m.add(f'<clipPath id="{m.clip}"><rect x="{u0:.2f}" y="{v0:.2f}" width="{u1 - u0:.2f}" height="{v1 - v0:.2f}"/></clipPath><g clip-path="url(#{m.clip})">')
    for n in done_wires:
        m.wire(n, False)
    for n in done_links:
        m.link(n, False)
    if crop:
        m.add('</g>')
    for n in links:
        m.link(n)
    for n in wires:
        m.wire(n)
    touched = {h for n in links for h in LINKS[n][0].split()} | {h for n in wires for h in WIRES[n][:2]}
    m.pads([h for h in USED if h not in touched], 'done')
    m.pads([h for h in USED if h in touched])
    return m.tags(links, wires)
