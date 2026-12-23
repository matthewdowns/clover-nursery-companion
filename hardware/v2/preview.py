"""Writes what render.py needs: the parts as meshes and a calculated glow for each flower.

    python preview.py [--name Wren] [--petals geum nigella] [--art my_art.py]

The files go to preview-meshes/, which git ignores. The glow is traced from the LED positions through the white
chamber to the window. How much each surface reflects or passes is assumed, not measured."""
from argparse import ArgumentParser
from math import pi
from pathlib import Path
import sys

import numpy as np
from scipy.ndimage import gaussian_filter
import shapely

import enclosure as e
import parts as real

CELL = 0.2                                    # glow map, mm per pixel
HALF = 20.0                                   # glow map reaches this far from the flower's centre
# assumed: share of light reflected
LINER, WHITE_MASK, WINDOW, BOARD, FLOOR = 0.85, 0.80, 0.55, 0.15, 0.70
THROUGH_MASK = 0.08                           # light that a 1.2 mm white mask still passes, against an opening
BLUR = 0.55                                   # how far light spreads inside the 0.6 mm window


def glow(kind, leds, n=1_500_000, seed=7):
    """Brightness across one window. 1.0 is about the brightest part with all seven LEDs lit."""
    rng = np.random.default_rng(seed)
    opening = e.flower(kind)
    shapely.prepare(opening)
    r_in = (e.RING_ID - 0.1) / 2 - e.LINER_T
    depth = (e.D - e.WINDOW - e.MASK) - (e.BASE_T + e.POST_J + e.BOARD + 1.6)
    at = np.array([p[:2] for p in leds], float)
    p = at[rng.integers(0, len(at), n)] + rng.uniform(-2.2, 2.2, (n, 2))
    z = np.zeros(n)

    def matte(count):
        c, a = np.sqrt(rng.random(count)), rng.random(count) * 2 * pi
        s = np.sqrt(1 - c * c)
        return s * np.cos(a), s * np.sin(a), c

    d = np.stack(matte(n), 1)
    w = np.full(n, len(at) / 7)
    size = round(2 * HALF / CELL)
    total = np.zeros((size, size))
    while len(w):
        with np.errstate(divide='ignore', invalid='ignore'):
            tz = np.where(d[:, 2] > 0, (depth - z) / d[:, 2], np.where(d[:, 2] < 0, -z / d[:, 2], np.inf))
            a, b, c = (d[:, :2] ** 2).sum(1), (p * d[:, :2]).sum(1), (p ** 2).sum(1) - r_in ** 2
            tw = np.where(a > 1e-12, (-b + np.sqrt(np.maximum(b * b - a * c, 0))) / a, np.inf)
        wall = tw < tz
        t = np.where(wall, tw, tz)
        p, z = p + d[:, :2] * t[:, None], np.clip(z + d[:, 2] * t, 0, depth)
        top = ~wall & (d[:, 2] > 0)
        open_ = np.zeros(len(w), bool)
        open_[top] = shapely.contains_xy(opening, p[top, 0], p[top, 1])
        i = np.clip(((p[top] + HALF) / CELL).astype(int), 0, size - 1)
        np.add.at(total, (i[:, 1], i[:, 0]), w[top] * np.where(open_[top], 1, THROUGH_MASK))
        r = np.hypot(p[:, 0], p[:, 1])
        w = w * np.where(wall, LINER, np.where(open_, WINDOW, np.where(top, WHITE_MASK, np.where(r < 11.5, BOARD, FLOOR))))
        lx, ly, lz = matte(len(w))
        nx, ny = -p[:, 0] / np.maximum(r, 1e-9), -p[:, 1] / np.maximum(r, 1e-9)
        d = np.stack([np.where(wall, nx * lz - ny * lx, lx), np.where(wall, ny * lz + nx * lx, ly),
                      np.where(wall, ly, np.where(top, -lz, lz))], 1)
        p = np.where(wall[:, None], p * (1 - 1e-7), p)
        keep = w > 0.004
        p, z, d, w = p[keep], z[keep], d[keep], w[keep]
    return gaussian_filter(total, BLUR / CELL) / n / CELL ** 2, opening


def evenness(image, opening):
    c = (np.arange(len(image)) + .5) * CELL - HALF
    x, y = np.meshgrid(c, c)
    v = image[shapely.contains_xy(opening.buffer(-0.7), x, y)]
    return np.percentile(v, 2) / np.percentile(v, 98)


def main():
    p = ArgumentParser(description=__doc__.split('\n')[0])
    p.add_argument('--name')
    p.add_argument('--petals', nargs=2, choices=list(e.PETAL), default=e.PETALS)
    p.add_argument('--art', type=Path)
    p.add_argument('--out', type=Path, default=e.HERE / 'preview-meshes')
    a = p.parse_args()
    kit = e.Kit(a.name, e.load_art(a.art).artwork(sys.modules['enclosure']) if a.art else None, a.petals)
    out = {}

    def add(name, s):
        t = e.mesh(s)
        out['v ' + name], out['f ' + name] = t.vertices.astype('f4'), t.faces.astype('i4')
    add('base', kit.base)
    for n in ('arch', 'planter'):
        add(n, kit.body[n])
        if n in kit.inlay:
            add(n + ' inlay', kit.inlay[n])
    for i, side in enumerate(('left', 'right')):
        add(side + ' liner', kit.liners[i])
        add(side + ' mask', kit.masks[i])
        for mode, leds in (('on', real.JEWEL_LEDS), ('night', real.JEWEL_LEDS[:1])):
            image, opening = glow(kit.petals[i], leds)
            out[f'glow {side} {mode}'] = image.astype('f4')
            print(f'{side} {kit.petals[i]}, {mode}: darkest/brightest {evenness(image, opening):.2f}')
    add('Boot key', kit.key)
    things = {**real.parts(), **real.perfboard()}
    metal = e.box(-7, 7, 40, 64, e.XIAO, 40)                 # the XIAO's jack and shield
    things.update({'XIAO': things['XIAO'] - metal, 'XIAO metal': things['XIAO'] ^ metal})
    for n, s in things.items():
        if n not in ('main board', 'wires behind the board'):
            add('real ' + n, s)
    add('real screws', real.add(real.m2_screw(*s) for s in real.screws()[:-2]))
    add('real key screws', real.add(real.m2_screw(*s) for s in real.screws()[-2:]))
    out['lead'] = np.array(real.antenna_lead(), 'f4')
    test = e.fit_test()
    add('fit-lug', test['fit-lug'])
    corner = test['fit-tongue'].rotate((0, 180, 0))          # as it sits on the base's corner
    x0, y0, z0, *_ = corner.bounding_box()
    add('fit-tongue', corner.translate((-x0, -y0, e.SKIN_Z0 - z0)))
    for n in range(1, 10):
        add(f'number {n}', e.prism(e.text(str(n), 0, 0, cap=4.4, width=0.95), 0, 0.2))
    a.out.mkdir(exist_ok=True)
    np.savez(a.out / 'scene.npz', **out)


if __name__ == '__main__':
    main()
