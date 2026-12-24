"""The parts of a Clover as solids for the drawings. The housing comes from hardware/v2/enclosure.py and the places on the
perfboard from tools/v2_wiring.py. The electronics are hardware/v2/parts.py's stand-ins, or finer ones of the same size."""
from math import atan2, cos, degrees, dist, hypot, pi, radians, sin
from pathlib import Path
import sys

import numpy as np
from manifold3d import CrossSection, Manifold

ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT / 'tools'), str(ROOT / 'hardware' / 'v2')]
import enclosure as e                                                        # noqa: E402
e.SEG = 40                         # Coarser curves, so that a drawing has fewer lines
import parts as real                                                         # noqa: E402
import v2_wiring as wiring                                                   # noqa: E402
from lines import DARK, MID, NEW, OLD, PLAIN, WARM, Thing                    # noqa: E402

box, cyl, cyl_y, cyl_x, add, hole = e.box, e.cyl, e.cyl_y, e.cyl_x, real.add, real.hole
TOP = e.BTOP                       # the perfboard's front face
BACK = e.BZ


def ball(x, y, z, r, n=16):
    return Manifold.sphere(r, n).translate((x, y, z))


def rod(a, b, r, n=16):
    """A round bar between two points."""
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    long = float(np.linalg.norm(d))
    if long < 1e-6:
        return ball(*a, r, n)
    flat = hypot(d[0], d[1])
    return (Manifold.cylinder(long, r, r, n).rotate((0, degrees(atan2(flat, d[2])), 0))
            .rotate((0, 0, degrees(atan2(d[1], d[0])))).translate(tuple(a)))


def smooth(points, n=8):
    """More points along a soft curve through these."""
    p = [np.array(q, float) for q in points]
    if len(p) < 3:
        return p
    p = [2 * p[0] - p[1], *p, 2 * p[-1] - p[-2]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for i in range(n):
            t = i / n
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-2]]


def wire(points, r=0.75, n=14, soft=True):
    """A bar along the points, mitred where it bends, so that no line crosses it."""
    p = [np.array(q, float) for q in (smooth(points) if soft else points)]
    p = [p[0]] + [b for a, b in zip(p, p[1:]) if np.linalg.norm(b - a) > 1e-3]
    d = [(b - a) / np.linalg.norm(b - a) for a, b in zip(p, p[1:])]
    cut = [d[0]] + [a + b for a, b in zip(d, d[1:])] + [d[-1]]
    side = np.cross(d[0], (0, 0, 1) if abs(d[0][2]) < .9 else (1, 0, 0))
    n = max(n, 18)
    turn = np.arange(n) * 2 * pi / n
    out = []
    for i, one in enumerate(d):
        side = side - one * (side @ one)
        side /= np.linalg.norm(side)
        ring = r * (np.outer(np.cos(turn), side) + np.outer(np.sin(turn), np.cross(one, side)))
        ends = [p[k] + ring - np.outer(ring @ cut[k] / (one @ cut[k]), one) for k in (i, i + 1)]
        out.append(Manifold.hull_points(np.concatenate(ends)))
    return add(out)


def rounded(x0, x1, y0, y1, z0, z1, r, n=24):
    s = CrossSection.square((x1 - x0 - 2 * r, y1 - y0 - 2 * r)).offset(r, quality=n)
    return Manifold.extrude(s, z1 - z0).translate((x0 + r, y0 + r, z0))


# ------------------------------------------------------------------ the main board
def perfboard():
    grid = [cyl_n(*hole(f'{c}{r}'), BACK - 1, TOP + 1, .5, 18) for c in wiring.COLS for r in range(1, wiring.ROWS + 1)]
    corners = [cyl_n(x, y, BACK - 1, TOP + 1, 1.1, 20) for x, y in e.HOLES]
    return rounded(e.BX0, e.BX0 + e.BW, e.BY0, e.BY0 + e.BH, BACK, TOP, 1.2) - add(grid + corners)


def cyl_n(x, y, z0, z1, r, n):
    return Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def leg(a, b, z, r=.3, down=None):
    """A part's leg: flat from its body to above the hole, then down through the board."""
    down = BACK - 2.0 if down is None else down
    return wire([(*a, z), (*b, z), (*b, down)], r, 18, soft=False)


def resistor(name, down=None):
    (x0, x1, y0, y1), _, pins = wiring.PARTS[name]
    y, r = (y0 + y1) / 2, 1.15
    z = TOP + r + .1
    body = cyl_x(x0, x1, y, z, r * .82) + cyl_x(x0, x0 + 1.6, y, z, r) + cyl_x(x1 - 1.6, x1, y, z, r)
    bands = add(cyl_x(x, x + .55, y, z, r * (.86 if .2 < f < .8 else 1.03)) for f, x in ((f, x0 + f * (x1 - x0)) for f in (.09, .36, .52, .82)))
    ends = sorted(hole(h) for h in pins)
    legs = leg((x0, y), ends[0], z, down=down) + leg((x1, y), ends[1], z, down=down)
    return [(body, WARM), (bands, DARK), (legs, MID)]


def ceramic(name, down=None):
    """A small disc on two legs."""
    pins = [hole(h) for h in wiring.PARTS[name][2]]
    (ax, ay), (bx, by) = sorted(pins)
    cx, cy, z = (ax + bx) / 2, (ay + by) / 2, TOP + 3.0
    disc = Manifold.sphere(2.1, 64).scale((1, .55, 1)) if ay == by else Manifold.sphere(2.1, 64).scale((.55, 1, 1))
    legs = add(wire([(cx + (x - cx) * .5, cy + (y - cy) * .5, z), (x, y, TOP + .9), (x, y, BACK - 2.0 if down is None else down)], .28, 18, soft=False) for x, y in pins)
    return [(disc.translate((cx, cy, z)), WARM), (legs, MID)]


def electrolytic(down=None):
    (x0, x1, y0, y1), _, pins = wiring.PARTS['100 uF']
    r, x = (x1 - x0) / 2, (x0 + x1) / 2
    z = TOP + r + .05
    can = cyl_y(x, y0, y1 - 1.2, z, r) + cyl_y(x, y1 - 1.2, y1 - .7, z, r * .93) + cyl_y(x, y1 - .7, y1, z, r)
    stripe = (cyl_y(x, y0 + .4, y1 - .1, z, r + .06) ^ box(x + r * .5, x + r + 1, y0, y1, z - r * .45, z + r * .82))
    minus = add(box(x + r * .7, x + r * .95, y0 + 1.6 + 2.6 * i, y0 + 3.0 + 2.6 * i, z + .5, z + r) for i in range(3)) ^ cyl_y(x, y0, y1, z, r + .14)
    legs = add(wire([(hx - (.25 if hx > x else -.25), y1 - .2, z), (hx, hy, z), (hx, hy, BACK - 2.0 if down is None else down)], .3, 18, soft=False) for hx, hy in (hole(h) for h in pins))
    return [(can, MID), (stripe, DARK), (minus, PLAIN), (legs, MID)]


def chip(down=None):
    (x0, x1, y0, y1), _, pins = wiring.PARTS['74AHCT14']
    z0, z1 = TOP + .5, TOP + 4.0
    body = box(x0, x1, y0 + .1, y1 - .1, z0, z1) - cyl(x0, (y0 + y1) / 2, z1 - .7, z1 + 1, 1.3)
    px, py = hole('E10')
    dot = cyl(px + .1, y0 + 1.2, z1 - .3, z1 + 1, .55)
    legs = []
    for h in pins:
        x, y = hole(h)
        s = -1 if y < (y0 + y1) / 2 else 1
        edge = y0 if s < 0 else y1
        legs += [box(x - .7, x + .7, min(edge - s * .3, y + s * .15), max(edge - s * .3, y + s * .15), z0 + 1.4, z0 + 1.7),
                 box(x - .7, x + .7, y - .15, y + .15, TOP + .3, z0 + 1.7), box(x - .25, x + .25, y - .15, y + .15, BACK - 1.6 if down is None else down, TOP + .4)]
    return [(body - dot, DARK), (add(legs), MID)]


def fuse(down=None):
    (x0, x1, y0, y1), _, pins = wiring.PARTS['Fuse']
    body = rounded(x0, x1, y0, y1, TOP + .5, TOP + 3.6, 2.6)
    legs = add(wire([(hx, y0 + .3, TOP + 2.0), (hx, hy, TOP + 2.0), (hx, hy, BACK - 2.0 if down is None else down)], .3, 18, soft=False) for hx, hy in (hole(h) for h in pins))
    return [(body, WARM), (legs, MID)]


def headers(down=None):
    """The XIAO's two strips of pins: long ends through the perfboard, short ends up."""
    out, pins = [], []
    down = BACK - 6.0 if down is None else down
    for c in 'EK':
        xs = [hole(f'{c}{r}') for r in range(1, 8)]
        x, y0, y1 = xs[0][0], xs[0][1], xs[-1][1]
        out.append(box(x - 1.22, x + 1.22, y0 - 1.22, y1 + 1.22, TOP, TOP + 2.5) - add(box(x + s * 1.3 - .3, x + s * 1.3 + .3, y0 + 2.54 * i + 1.0, y0 + 2.54 * i + 1.54, TOP - 1, TOP + 4) for s in (-1, 1) for i in range(6)))
        pins += [box(x - .32, x + .32, y - .32, y + .32, down, TOP + 5.6) for _, y in xs]
    return [(add(out), DARK), (add(pins), MID)]


def xiao(plug=True, z=None):
    """The XIAO ESP32-C5 by itself, jack down. z: its component side."""
    z = e.XIAO if z is None else z
    x0, x1, y0, y1 = wiring.PARTS['XIAO'][0]
    pins = [hole(h) for h in wiring.PARTS['XIAO'][2]]
    board = rounded(x0, x1, y0, y1, z - 1.2, z, 1.8) - add(cyl_n(x, y, z - 2, z + 1, .45, 14) for x, y in pins)
    pads = add(cyl_n(x, y, z - 1.21, z + .03, .85, 18) - cyl_n(x, y, z - 2, z + 1, .45, 14) for x, y in pins)
    jack = Manifold.batch_hull([cyl_y(s * 2.9, 44.25, 51.6, z + 1.6, 1.6) for s in (-1, 1)])
    jack -= Manifold.batch_hull([cyl_y(s * 2.8, 43, 48.5, z + 1.6, 1.15) for s in (-1, 1)])
    shield = rounded(-6.0, 6.0, 52.4, 63.6, z - .01, z + 2.4, .6)
    buttons = [(box(bx - 1.5, bx + 1.5, by - 1.2, by + 1.2, z - .01, z + 1.2), MID) for bx, by in (e.BOOT, e.RESET)]
    caps = add(cyl_n(bx, by, z + 1.1, z + 1.8, .75, 18) for bx, by in (e.BOOT, e.RESET))
    sx, sy = real.SOCKET
    socket = box(sx - 1.3, sx + 1.3, sy - 1.3, sy + 1.3, z - .01, z + .5) + (cyl_n(sx, sy, z, z + 1.1, 1.0, 20) - cyl_n(sx, sy, z + .4, z + 2, .75, 20)) + cyl_n(sx, sy, z, z + 1.1, .25, 10)
    out = [(board, DARK), (pads, PLAIN), (jack + shield, PLAIN), *buttons, (caps, DARK), (socket, PLAIN)]
    if plug:
        out.append((cyl_n(sx, sy, z + 1.0, z + 2.4, 1.6, 22), MID))
    return out


BOARD_PARTS = {'100k': resistor, '47k': resistor, '10k': resistor, '330': resistor, '100 nF, small': ceramic, '100 nF': ceramic}


def on_board(name, down=None):
    if name in BOARD_PARTS:
        return BOARD_PARTS[name](name, down)
    return {'100 uF': electrolytic, '74AHCT14': chip, 'Fuse': fuse, 'headers': headers}[name](down)


# ------------------------------------------------------------------ the parts on wires
def antenna(stuck=True):
    x0, x1, y0, y1 = e.ANT
    if stuck:
        lead = wire(real.antenna_lead(), .56, 12, soft=False)
        return [(box(x0, x1, y0, y1, 13.6, 13.95), WARM), (box(-9, -5.5, 134.3, 137.2, 13.9, 14.9), MID), (lead, DARK)]
    # lying loose, from the socket off to the left
    return None


def moved(pieces, x=0, y=0, z=0, turn=None, about=(0, 0, 0)):
    out = []
    for s, style in pieces:
        if turn:
            s = s.translate(tuple(-q for q in about)).rotate(turn).translate(about)
        out.append((s.translate((x, y, z)), style))
    return out


def jewel(x=0.0, y=0.0, z=None, front=True):
    z = e.BASE_T + e.POST_J if z is None else z
    board = cyl(x, y, z, z + 1.6, 11.5) - add(cyl_n(x + dx, y, z - 1, z + 3, 1.1, 18) for dx in (-9.5, 9.5))
    leds = []
    for lx, ly, turn in real.JEWEL_LEDS:
        one = box(-2.5, 2.5, -2.5, 2.5, z + 1.59, z + 3.1) - cyl_n(0, 0, z + 2.7, z + 4, 1.9, 24)
        leds.append(one.rotate((0, 0, turn)).translate((x + lx, y + ly, 0)))
    return [(board, DARK), (add(leds), PLAIN)]


def sensor(name):
    solid = {'CO2': real.co2_sensor, 'Light': real.light_sensor, 'Air': real.air_sensor, 'Clock': real.clock}[name]()
    return [(solid, MID)]


RUNS = {                          # the ways of the loose wires, as in hardware/v2/render.py
    'CO2': [(-33.6, 38, 9), (-33.6, 47, 8.4), (-26, 55, 8.6), (-25.8, 74, 9.4), (-21, 82, 10), (2, 83, 10), (18, 82, 10), (25, 75, 9.5), (24.6, 66, 7.5)],
    'Air': [(38, 21.5, 7.6), (38, 40, 8.6), (37.6, 50, 8.6), (32, 56, 9), (29.7, 63, 7.5)],
    'Clock': [(15.5, 26, 9), (15.5, 38, 10), (15.8, 46.5, 10), (21.8, 50, 9.8), (26, 56, 9), (31.5, 63, 7.5)],
    'Light': [(-36.6, 80, 10.6), (-33, 84.4, 10.6), (-24, 84.6, 10.4), (2, 84.6, 10.4), (22, 84, 10), (28, 75, 9.5), (27.2, 66, 7.5)],
    'Lights': [(-17.8, 79.5, 7), (-17.8, 84, 7.6), (-19, 87, 5.4), (-22.6, 90, 4.2), (-22.6, 96, 4.2)],
    'Between': [(-11, 107.8, 4.6), (-5, 109.6, 4.6), (0, 110.8, 4.6), (5, 109.6, 4.6), (11, 107.8, 4.6)],
}
FOAM = {                          # x0, x1, y0, y1, z0, z1, as in render.py
    'slots': [(-36.5, -30.7, 43.2, 45.7, 2.6, 15.5), (34.6, 39.4, 43.2, 45.7, 2.6, 15.5)],
    'light': [(-45.2, -38.6, 57.4, 72.0, 9.2, 16.4)],
    'rings': [(-27.2, -18.0, 87.4, 90.4, 2.6, 7.8), (-7.6, -4.9, 101.7, 111.0, 2.6, 5.6), (4.9, 7.6, 101.7, 111.0, 2.6, 5.6)],
}


def run(name, r=1.2):
    return [(wire(RUNS[name], r, 14), DARK if name != 'Between' else DARK)]


def screw(x, y, z, long=6.0, head=1.9, r=.95):
    """A small self-tapping screw whose head sits at z, pointing down."""
    s = cyl_n(x, y, z, z + .5, head, 24) + Manifold.cylinder(1.0, head, head * .7, 24).translate((x, y, z + .5))
    s -= box(x - 1.1, x + 1.1, y - .22, y + .22, z + .8, z + 3) + box(x - .22, x + .22, y - 1.1, y + 1.1, z + .8, z + 3)
    thread = [Manifold.cylinder(.42, r * .72, r, 18).translate((x, y, z - .5 - i * .85)) for i in range(int((long - 1.4) / .85) + 1)]
    return [(add([s, cyl_n(x, y, z - long + 1.2, z + .01, r * .7, 18), Manifold.cylinder(1.25, .1, r * .7, 18).translate((x, y, z - long)), *thread]), PLAIN)]


# ------------------------------------------------------------------ parts by themselves, for the lists
def plug(y=10.2, long=34.0):
    """A USB-C plug pointing up the wall, its body starting at y, and a piece of cable."""
    z = e.JACK_Z
    w, t = e.PLUG_W / 2, e.PLUG_T / 2
    body = Manifold.batch_hull([cyl_y(s * (w - t), y, y + long - 6.5, z, t) for s in (-1, 1)])
    tip = Manifold.batch_hull([cyl_y(s * 3.0, y + long - 6.6, y + long, z, 1.2) for s in (-1, 1)])
    return [(body, PLAIN), (tip, MID), (cyl_y(0, y - 7, y, z, 2.9) + cyl_y(0, y - 40, y, z, 2.1), PLAIN)]


def tie():
    return [(real.cable_tie(), DARK)]


def styled(pieces, style=None):
    """Things for `draw`. Without a style, each piece keeps the look of what it's made of."""
    if style is NEW:
        tint = {id(DARK): (236, 160, 104), id(MID): (255, 205, 160), id(WARM): (255, 196, 146), id(PLAIN): (255, 226, 198)}
        from dataclasses import replace
        return [Thing(s, replace(NEW, fill=tint.get(id(own), NEW.fill))) for s, own in pieces]
    return [Thing(s, style or own) for s, own in pieces]
