"""Clover v2 housing: a wall base, two slide-on skins and two flower lights. Millimetres.

    python enclosure.py                                   the plain kit, written to this folder
    python enclosure.py --name Wren --out DIR             a name inlaid on the planter
    python enclosure.py --petals poppy nigella --out DIR  other flowers, left then right
    python enclosure.py --art my_art.py                   your own inlay, written next to the art file

An art module defines artwork(clover). It receives this module and returns shapely geometry, seen from
the front, in the axes below. The geometry becomes a flush second colour, INLAY deep, in whichever skin
it lies on. NAME and PETALS in the module are used unless the command line sets them.

Axes: origin at the bottom centre, on the wall. x right, y up, z from the wall into the room.
"""
from argparse import ArgumentParser
import importlib.util
from math import copysign, cos, hypot, pi, sin, sqrt
from pathlib import Path
import struct
import sys
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import lib3mf
from manifold3d import CrossSection, Error, Manifold
import numpy as np
from shapely import LineString, Point, Polygon, affinity, box as rect, get_parts, union_all
from shapely.geometry.polygon import orient
import trimesh

from lettering import curve, text

HERE = Path(__file__).resolve().parent

# ------------------------------------------------------------------ outside
W, H, D = 96.0, 152.0, 19.0        # overall
R = W / 2                          # arch radius
YC = H - R                         # arch centre
CORNER = 6.0                       # planter's bottom corners
GAP0, GAP1 = 41.6, 43.0            # shadow gap between planter and arch
SHOULDER = 2.0                     # how far the front edge steps in
SHOULDER_H = SHOULDER * (1 + sqrt(2))   # the edge leaves the face at 45 degrees and curves into the side
GAP_EDGE = 0.6                     # small bevel on both edges of the gap

# ------------------------------------------------------------------ skins
WALL, FRONT = 2.0, 2.0
WINDOW = 0.6                       # over each flower and the light sensor
SKIN_Z0 = 0.6                      # the skins stop short of an uneven wall
INLAY = 0.6                        # second-colour depth, three 0.2 layers
SLIDE = 1.8                        # each skin goes on this much low, then slides up
ENGAGE = 1.5                       # tongue under lug
FIT = 0.25                         # clearance between tongue and lug

# ------------------------------------------------------------------ base
BASE_T = 2.5
BASE_INSET = 2.3                   # 0.3 inside the skins' walls
M2_HOLE, M2_DEEP = 1.7, 4.6        # for M2 x 6 self-tapping screws. Check yours with the fit test.
M2_LONG = 6.0
POST, POST_S, POST_J = 5.0, 3.0, 2.5   # post heights: light sensor and clock, air sensors, Jewels

# ------------------------------------------------------------------ flowers
FX, FY = 22.6, 105.5
RING_ID, RING_OD = 32.0, 34.4
LINER_T = 0.85                     # two 0.42 lines
LINER_OPEN = 32.6                  # outside, before it is squeezed into the ring
LINER_SLIT = 3.0
MASK = 1.2                         # thick enough to hold most of the light back
MASK_D = 31.6
FLOWER_R = 14.2
HEART_R = 3.4                      # the flower's centre
RIB = 1.1                          # mask left between petals

# ------------------------------------------------------------------ main board, a 40 x 60 mm perfboard
# tools/v2_wiring.py says where each part sits on it. check.py makes sure the two agree.
BX0, BY0, BW, BH = -23.65, 46.0, 60.0, 40.0
UNDER = 1.2                        # the base is this thick behind it, which leaves 3.3 mm, enough for two wires that cross
BZ = BASE_T + 2.0                  # underside
BOARD = 1.6                        # thickness of every board
BTOP = BZ + BOARD
HOLES = [(BX0 + a, BY0 + b) for a in (2.0, 58.0) for b in (2.0, 38.0)]   # measured in Adafruit's photos
HOLE_PLAY = 0.4                    # Adafruit's page puts each hole this much further in, both ways. The posts take either.
XIAO = BTOP + 2.5 + 1.2            # its component side: the header's spacer and the XIAO's own board
JACK_Z = XIAO + 1.6                # plug axis
PLUG_W, PLUG_T = 12.35, 6.65       # the largest plug that fits. The Raspberry Pi charger's is 6.65 thick.

# ------------------------------------------------------------------ Boot key: a printed lever, flat underneath
KEY_Z = XIAO + 2.5                 # rests this far above the XIAO, clear of a button up to 2 mm tall
KEY_T = 1.4                        # its springy part
KEY_PAD = (-15.4, -9.3, 36.5, 47.0)   # the finger pad, x and y
KEY_HOLES = [(-8.0, 88.3), (-3.0, 88.3)]
KEY_STOP = 6.4                     # the pad lands here, before the button is pushed too hard
BOOT, RESET = (-4.42, 66.12), (4.06, 66.12)   # the buttons themselves, from Seeed's board file

# ------------------------------------------------------------------ planter, ranges in x
POCKET_L = (-46.0, -21.2)
WALL_L = (-21.2, -19.6)
WELL = (-19.6, 29.4)               # plug, lock screw and clock
WALL_R = (29.4, 31.0)
POCKET_R = (31.0, 46.0)
SLOT, SLOT_STEP = 2.0, 3.6         # vent width and spacing
CABLE_X = 3.2                      # the way out for the cable, half its width
LOCK_X, LOCK_Z = -15.2, 8.5        # one more M2 x 6, from below
LOCK_SEAT = 2.4                    # its head sits this deep
LOCK_LIP = 1.8                     # the thread bites here, so the loosened screw stays with the planter
LOCK_Y = 4.4                       # underside of the lug it screws into

# ------------------------------------------------------------------ the rest
TOP_SCREW = (0.0, 105.5)           # wall screws, #8
LOW_SCREW = (0.0, 18.0)
CABLE_R = 2.6                      # groove for the power cable
TIE, TIE_R = (4.0, 7.4), (4.3, 6.3)   # the cable tie's curved way behind the cable: y, and its radius about the cable
ANT = (-20.0, 20.0, 123.1, 143.1)
FORKS = [(2.4, 86.6, 90.4, 11.2), (3.8, 119.8, 122.8, 12.9)]   # they keep the antenna's lead between the rings: x, y range, slot's floor
FORK_TOP = 15.6
SPRING_X, SPRING_Y = (44.1, 45.7), (84.0, 100.0)   # a spring in each edge of the base, from its root up to its tip.
SPRING_TOP, STEP = 5.0, 1.0        # A step inside the arch's wall rests on it, so the arch stays up without the planter.
SEAM_X = 44.3                      # the base keeps inside this at the gap, so the collar can pass
VEML_XY = (-45.5, 52.0)            # lower left corners of the four small boards
CO2_XY, SGP_XY, CLOCK_XY = (-44.0, 3.0), (32.8, 8.0), (7.9, 4.0)
CO2_WIRES, SGP_WIRES, CLOCK_WIRES = (-36.6, -30.6), (34.5, 39.5), (13.5, 17.5)   # slots in the panel, x
LIGHT_Y, LIGHT_Z, LIGHT_D = VEML_XY[1] + 12.7, 10.5, 12.0

# ------------------------------------------------------------------ printing and defaults
SKIN_COLOR = ('Warm white', '#F2ECE1')
PLANTER_COLOR = ('Clay', '#CF9A7E')
ART_COLOR = ('Sage', '#7F9A78')
WHITE = ('White', '#FFFFFF')
PETALS = ('geum', 'nigella')       # left, right
PLATE = 128.0                      # plate centre in the 3MF files

TZ0, TZ1 = BASE_T + 0.25, BASE_T + 1.35     # tongues: back face, and front face at the tip
LUG_TOP = BASE_T + 4.6
ROOT = 3.6                         # tongues run up into the wall at 45 degrees over this height
LOW_T = (47.0, 53.4)               # arch's lower tongues, y
UP_T = (128.0, 134.5)              # arch's upper tongues, y
PLANTER_T = 43.3                   # planter's tongue tip, y

# The collar: the floor of the shadow gap. It is part of the planter, runs round the front and both sides, and ends
# just behind the arch, so the white base never shows. Air from the sensor pockets leaves over its top edge.
COLLAR_TOP = 43.3
COLLAR_FACE = 59.1                 # y + z on its front, which slopes at 45 degrees to print without support
COLLAR_X = 45.7                    # its outside at the sides
SEG = 96


# ================================================================== solids
def cross(shape):
    rings = []
    for p in get_parts(shape):
        if p.geom_type == 'Polygon' and p.area > 1e-6:
            p = orient(p, 1.0)
            rings += [np.round(np.asarray(r.coords)[:-1], 5) for r in (p.exterior, *p.interiors)]
    return CrossSection(rings)


def prism(shape, z0, z1):
    return Manifold.extrude(cross(shape), z1 - z0).translate((0, 0, z0))


def prism_x(yz, x0, x1):
    """A profile of (y, z) points, run from x0 to x1."""
    return Manifold.extrude(cross(orient(Polygon(yz), 1.0)), x1 - x0).transform(np.array([[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]], float))


def box(x0, x1, y0, y1, z0, z1):
    return Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def span(sx, a, b):
    """A range given for the right side, mirrored for sx = -1."""
    return sorted((sx * a, sx * b))


def cyl(x, y, z0, z1, r, r2=None):
    return Manifold.cylinder(z1 - z0, r, r if r2 is None else r2, SEG).translate((x, y, z0))


def cyl_x(x0, x1, y, z, r):
    return Manifold.cylinder(x1 - x0, r, r, SEG).rotate((0, 90, 0)).translate((x0, y, z))


def cyl_y(x, y0, y1, z, r, r2=None):
    return Manifold.cylinder(y1 - y0, r, r if r2 is None else r2, SEG).rotate((-90, 0, 0)).translate((x, y0, z))


def vent_y(x, y0, y1, z0, z1):
    """A round-ended slot through a horizontal wall."""
    r = SLOT / 2
    return box(x - r, x + r, y0, y1, z0 + r, z1 - r) + cyl_y(x, y0, y1, z0 + r, r) + cyl_y(x, y0, y1, z1 - r, r)


def vent_x(x0, x1, y, z0, z1):
    r = SLOT / 2
    return box(x0, x1, y - r, y + r, z0 + r, z1 - r) + cyl_x(x0, x1, y, z0 + r, r) + cyl_x(x0, x1, y, z1 - r, r)


def outline(inset=0.0):
    """The arch-and-planter shape. The point count never changes, so insets line up."""
    r, c, n, k = R - inset, max(CORNER - inset, 0.01), 144, 16
    pts = [(r * cos(pi * i / n), YC + r * sin(pi * i / n)) for i in range(n + 1)]
    for cx, a0 in ((-R + CORNER, pi), (R - CORNER, 1.5 * pi)):
        pts += [(cx + c * cos(a0 + pi / 2 * i / k), CORNER + c * sin(a0 + pi / 2 * i / k)) for i in range(k + 1)]
    return Polygon(pts)


def band(y0, y1):
    return rect(-60, y0, 60, y1)


def shoulder(z):
    """How far the outside has stepped in at height z."""
    radius = SHOULDER / (1 - cos(pi / 4))
    t = max(0.0, z - (D - SHOULDER_H))
    return radius - sqrt(radius ** 2 - t ** 2)


def shell():
    """Both skins as one closed form: soft front edge outside, a 45 degree fillet inside it."""
    e = 0.001
    zs = [SKIN_Z0, *(D - SHOULDER_H + SHOULDER_H * i / 10 for i in range(11))]
    outer = Manifold.batch_hull([prism(outline(shoulder(z)), z - (e if z == D else 0), z + (0 if z == D else e)) for z in zs])
    top, f = D - FRONT, 1.0
    inner = Manifold.batch_hull([prism(outline(WALL), -1, top - f), prism(outline(WALL + f), top - e, top)])
    return outer - inner


def inside(clear, z0, z1):
    """What fits inside the skins with this much clearance, fillet included."""
    top, f, e = D - FRONT - clear, 1.0, 0.001
    a = prism(outline(WALL + clear), z0, min(z1, top - f))
    if z1 > top - f:
        a = Manifold.batch_hull([a, prism(outline(WALL + clear + z1 - top + f), z1 - e, z1)])
    return a


def gap_bevel(y, up):
    """Trims the front and side edges beside the shadow gap."""
    g, s = GAP_EDGE, 1 if up else -1
    cut = prism_x([(y - s, D - g - 1), (y + s * (g + 1), D + 1), (y - s, D + 1)], -60, 60)
    for sx in (-1, 1):
        cut += prism(Polygon([(sx * (R - g - 1), y - s), (sx * (R + 1), y + s * (g + 1)), (sx * (R + 1), y - s)]), -1, D + 1)
    return cut


# ================================================================== slide-on lock
# A tongue on the skin slides up behind a lug on the base. The faces that meet slope at 45 degrees,
# so both print without support, and tightening the lock screw draws the skin to the wall.
def tongue_yz(y0, y1):
    return [(y0, TZ0), (y1, TZ0), (y1, TZ1), (y1 - ROOT, TZ1 + ROOT), (y0, TZ1 + ROOT)]


def lug_yz(y1, y_end):
    slope = TZ1 + FIT * sqrt(2) + y1                               # y + z on the lug's sloping face
    tip, root = y1 - ENGAGE, y1 + 0.3
    return [(root, BASE_T - 0.1), (y_end, BASE_T - 0.1), (y_end, LUG_TOP), (tip, LUG_TOP), (tip, slope - tip), (root, slope - root)]


def ring_part(sx, r0, r1, z0, z1):
    a = cyl(0, YC, z0, z1, r1) - cyl(0, YC, z0 - 1, z1 + 1, r0)
    return a ^ box(*span(sx, 1, 60), YC, H + 5, z0 - 1, z1 + 1)


def arch_tongues():
    s = Manifold()
    in_x, out_x = 42.4, R - WALL + 0.6
    for sx in (-1, 1):
        low = prism_x(tongue_yz(*LOW_T), *span(sx, in_x, out_x))
        wedge = Polygon([(sx * (in_x - 1), TZ1 - 1), (sx * (in_x + ROOT + 1), TZ1 + ROOT + 1), (sx * (in_x - 1), TZ1 + ROOT + 1)])
        low -= Manifold.extrude(cross(orient(wedge, 1.0)), 20).rotate((90, 0, 0)).translate((0, LOW_T[1] + 1, 0))
        up = prism_x(tongue_yz(*UP_T), *span(sx, 1, 60)) ^ ring_part(sx, in_x, out_x, 0, 20)
        up -= box(-31, 31, 100, 150, -1, 40)                            # no sharp inner corner
        up -= cyl(0, YC, TZ1 - 1, TZ1 + ROOT + 1, in_x - 1, in_x + ROOT + 1)
        s += low + up
    return s


# ================================================================== flowers and artwork
# Half a petal from base to tip: (along, half width). These are the six petal shapes of the app's flowers.
PETAL = {
    'geum': (5, 1.16, [(0, .13), (.14, .2), (.34, .3), (.56, .385), (.75, .425), (.89, .375), (.975, .26), (.975, .13), (.84, 0)]),
    'poppy': (5, 1.25, [(0, .13), (.12, .2), (.28, .3), (.46, .39), (.64, .48), (.8, .475), (.92, .35), (.985, .17), (1, 0)]),
    'marigold': (9, 1.36, [(0, .05), (.15, .095), (.4, .15), (.65, .172), (.84, .17), (.94, .14), (1, .06), (1, 0)]),
    'nigella': (8, 1.02, [(0, .04), (.1, .075), (.24, .17), (.42, .255), (.58, .245), (.73, .16), (.87, .062), (1, 0)]),
    'chicory': (9, 1.10, [(0, .04), (.2, .08), (.5, .135), (.78, .168), (.9, .172), (1, .162), (.93, .08), (1, 0)]),
    'cornflower': (8, 1.0, [(0, .05), (.24, .06), (.42, .08), (.52, .14), (.6, .24), (.7, .385), (.76, .2), (.95, .27), (.86, .09), (1, 0)]),
}


def flower(kind, x=0.0, y=0.0):
    """The light openings of one mask: a round heart, and petals standing clear of it and of each other."""
    count, wide, edge = PETAL[kind]
    r0, r1 = HEART_R + RIB, FLOWER_R
    half = [(r0 + (r1 - r0) * u, w * wide * r1) for u, w in edge]
    petal = Polygon([(-w, u) for u, w in half] + [(w, u) for u, w in reversed(half)]).buffer(0)
    petal = petal.union(Point(0, r0 + 1.0).buffer(0.8, quad_segs=8))
    a = pi / count
    apex = RIB / 2 / sin(a)
    sector = Polygon([(0, apex), (40 * sin(a), apex + 40 * cos(a)), (-40 * sin(a), apex + 40 * cos(a))])
    ring = Point(0, 0).buffer(r1, quad_segs=48) - Point(0, 0).buffer(r0, quad_segs=48)
    petal = petal.intersection(sector).intersection(ring).buffer(-0.45, quad_segs=8).buffer(0.45, quad_segs=8)
    parts = [Point(0, 0).buffer(HEART_R, quad_segs=32)]
    parts += [affinity.rotate(petal, 360 * i / count, origin=(0, 0)) for i in range(count)]
    return affinity.translate(union_all(parts), x, y)


def bez(a, b, c, d, n=28):
    return [tuple((1 - t) ** 3 * a[k] + 3 * t * (1 - t) ** 2 * b[k] + 3 * t * t * (1 - t) * c[k] + t ** 3 * d[k] for k in (0, 1))
            for t in (i / n for i in range(n + 1))]


def stem(points, w0=1.5, w1=1.1):
    """A line that thins from w0 to w1, with round ends."""
    n = len(points) - 1
    return union_all([LineString(points[i:i + 2]).buffer((w0 + (w1 - w0) * i / n) / 2, quad_segs=8) for i in range(n)])


def leaf(x, y, angle, length, width, vein=0.8):
    """A pointed leaf from (x, y), split by a vein in the skin's own colour. angle: degrees from upright, clockwise."""
    n = 24
    side = [(width / 2 * sin(pi * (i / n) ** 0.8) ** 0.9, length * i / n) for i in range(n + 1)]
    a = Polygon(side + [(-px, py) for px, py in reversed(side)]).buffer(0)
    if vein:
        a = a.difference(rect(-vein / 2, length * 0.2, vein / 2, length * 0.8))
    a = a.buffer(-0.4, quad_segs=8).buffer(0.4, quad_segs=8)
    return affinity.translate(affinity.rotate(a, -angle, origin=(0, 0)), x, y)


def clover_leaf(x, y, r, turn=0.0):
    """Three heart-shaped leaflets."""
    half = curve((0, 0), (.17, .22), (.38, .5), (.5, .76), (.42, .97), (.22, 1.02), (0, .86))
    heart = affinity.scale(Polygon(half + [(-a, b) for a, b in reversed(half)]).buffer(0), r, r, origin=(0, 0))
    return affinity.translate(union_all([affinity.rotate(heart, turn + a, origin=(0, 0)) for a in (0, 112, -112)]), x, y)


def garden():
    """The default artwork: two stems rising to the hidden flowers, and a small clover between them."""
    top = FY - FLOWER_R - 1.0
    art = []
    for sx in (-1, 1):
        line = bez((sx * 7.0, GAP1 - 0.5), (sx * 8.5, 62), (sx * FX, 66), (sx * FX, top))
        art.append(stem(line))
        art += [leaf(*line[9], sx * 78, 17.5, 7.4), leaf(*line[17], sx * 62, 14.5, 6.4)]
        art += [leaf(sx * FX, top - 3.4, a, 6.6, 2.5, 0) for a in (-58, 58)]          # sepals under the flower
    art += [stem(bez((0, GAP1 - 0.5), (0, 48), (0.8, 57), (0, 67.5)), 1.4, 1.1), clover_leaf(0, 67, 8.4)]
    return union_all(art)


def art_shapes(art, name):
    """Splits the artwork between the skins and checks that it can be printed."""
    shape = art if art is not None else garden()
    if name:
        shape = shape.union(text(name, 0, 20))
    face = outline(SHOULDER + 0.2)
    out = {}
    for skin, y0, y1 in (('arch', GAP1 + GAP_EDGE, H), ('planter', 0, GAP0 - GAP_EDGE)):
        s = shape.intersection(face).intersection(band(y0, y1))
        s = union_all([p for p in get_parts(s) if p.geom_type == 'Polygon' and p.area > 0.4])
        lost = s.area - s.buffer(-0.38).buffer(0.381).area
        if lost > 0.03 * s.area + 0.3:
            sys.exit(f'Some of the {skin} artwork is thinner than 0.8 mm. Make its lines wider.')
        out[skin] = s
    for x in (-FX, FX):
        if out['arch'].intersection(Point(x, FY).buffer(FLOWER_R)).area > 0.01:
            sys.exit(f'The artwork covers a flower light. Keep it {FLOWER_R} mm from ({x}, {FY}).')
    return out


# ================================================================== skins
def spring(sx):
    """Part of the base's edge, cut free. Its tip slopes at 45 degrees, so a firm pull on the arch bends it out of the way."""
    (x0, x1), (y0, y1) = SPRING_X, SPRING_Y
    def bar(x, z):
        return prism(Polygon([(x0, y0 - 4), (x, y0 - 4), (x, y1 + x0 + 0.6 - x), (x0 + 0.6, y1), (x0, y1)]), 0, z)
    s = Manifold.batch_hull([bar(x1, SPRING_TOP - 0.8), bar(x1 - 0.8, SPRING_TOP)])
    return s if sx > 0 else s.mirror((1, 0, 0))


def step(sx):
    """Inside the arch's wall, just above the spring's tip. It slopes on every side: to print, to slide on and to come off."""
    x0, x1 = R - WALL - STEP, R - WALL + 0.1
    y0 = SPRING_Y[1] + SPRING_X[0] + 0.6 + 0.2 - x0                     # the slopes meet when the arch sinks 0.2
    low, high = y0 + x0 - x1, y0 + 1.5 + x1 - x0
    s = Manifold.batch_hull([prism(Polygon([(x1, low), (x0, y0), (x0, y0 + 1.5), (x1, high)]), 1.5, 4.2), box(x1 - 0.15, x1, low, high, SKIN_Z0, 5.2)])
    return s if sx > 0 else s.mirror((1, 0, 0))


def arch_skin():
    s = (shell() ^ box(-60, 60, GAP1, 200, -5, 40)) - gap_bevel(GAP1, True)
    for x in (-FX, FX):
        ring = cyl(x, FY, BASE_T + 0.4, D - 1.0, RING_OD / 2) - cyl(x, FY, 0, 40, RING_ID / 2)
        wires = box(min(0, x), max(0, x), FY - 4, FY + 4 + SLIDE, 0, 5.2)   # across to the other flower
        if x < 0:
            wires += box(x - 5, x + 5, FY - 20, FY - 14, 0, 8.0)       # and in from the perfboard, at the left flower's foot
        s += ring - wires                                              # Both leave room while the arch is still low.
        s -= cyl(x, FY, D - FRONT - 0.5, D - WINDOW, RING_ID / 2)
    s += arch_tongues()
    s -= prism_x([(GAP1 - 1, D - FRONT - 1), (GAP1 + 1.7, D - FRONT - 1), (GAP1 - 1, D - FRONT + 1.7)], -R + WALL, R - WALL)   # room for the air
    for sx in (-1, 1):
        s += step(sx)
        s += box(*span(sx, SEAM_X + 0.4, R - WALL + 0.5), COLLAR_TOP + 0.05, LOW_T[0] + 0.5, BASE_T + 0.3, D - FRONT + 0.1)   # rests on the collar
        s += box(*span(sx, 42.4, R - WALL + 0.5), 45.1, LOW_T[0] + 0.5, 11.8, D - FRONT + 0.1)
    return s - cyl_x(-R + WINDOW, -40, LIGHT_Y, LIGHT_Z, LIGHT_D / 2)


def pocket_vents(pocket):
    """As many slots as fit, evenly spaced about the middle."""
    n = int((pocket[1] - pocket[0] - SLOT - 1.6) / SLOT_STEP) + 1
    return [sum(pocket) / 2 + SLOT_STEP * (i - (n - 1) / 2) for i in range(n)]


def floor_vents():
    """Slots in the planter's underside, clear of its corners, walls, lock screw and cable."""
    solid = [WALL_L, WALL_R, (LOCK_X - 4.9, LOCK_X + 4.7), (-CABLE_X, CABLE_X)]
    return [x for x in (SLOT_STEP * i for i in range(-11, 12)) if all(x + SLOT / 2 + 0.8 <= a or x - SLOT / 2 - 0.8 >= b for a, b in solid)]


def collar():
    y, top, face, back = GAP0 - 0.5, COLLAR_TOP, COLLAR_FACE, COLLAR_FACE - 1.8
    low = JACK_Z + PLUG_T / 2 + 0.3                                     # clear of the plug and the Boot key
    s = prism_x([(y, face - GAP0), (GAP0, face - GAP0), (top, face - top), (top, low), (back - low, low), (GAP0, back - GAP0), (y, back - GAP0)], -COLLAR_X, COLLAR_X)
    for sx in (-1, 1):
        for x0, z0 in ((COLLAR_X - 0.9, SKIN_Z0), (COLLAR_X - 2.4, back - top)):       # the side, and a thicker corner
            s += prism_x([(y, z0), (top, z0), (top, face - top), (GAP0, face - GAP0), (y, face - GAP0)], *span(sx, x0, COLLAR_X))
    i, z = R - COLLAR_X, face - top - 0.5
    s = s ^ Manifold.batch_hull([prism(outline(i), 0, z), prism(outline(i + 1.5), z + 1.5, D)])      # softens the corner
    for sx in (-1, 1):
        s += box(*span(sx, COLLAR_X - 0.9, R - WALL + 0.5), y - 0.6, GAP0, SKIN_Z0, 5)      # joins it to the wall
    return s


def planter_skin():
    s = (shell() ^ box(-60, 60, -5, GAP0, -5, 40)) - gap_bevel(GAP0, False)
    y0, y1 = GAP0 - 2.0, GAP0 + 1
    roof = prism(outline(1.0).intersection(band(y0, GAP0)), SKIN_Z0 + 2.2, D - 1.5)
    roof -= box(*WELL, y0 - 1, y1, 0, 15.6)
    for pocket, wires in ((POCKET_L, CO2_WIRES), (POCKET_R, SGP_WIRES)):
        for x in pocket_vents(pocket):
            roof -= vent_y(x, y0 - 1, y1, 11.0, 14.8)
        roof -= box(wires[0] - 1.4, wires[1] + 1.4, y0 - 1, y1, 0, 10.2)
    s += roof + collar()
    for a, b in (WALL_L, WALL_R):
        s += box(a, b, 1.2, GAP0 - 1, BASE_T + 0.3, D - 1.5)
    s -= box(-CABLE_X, CABLE_X, -1, 2.5, -1, JACK_Z + CABLE_X - 1) + cyl_y(0, -1, 2.5, JACK_Z + 0.2, CABLE_X)
    for x in floor_vents():
        s -= vent_y(x, -1, 2.5, 3.6, 14.5)
    for sx in (-1, 1):
        for i in range(6):
            s -= vent_x(*span(sx, 45.0, 49.0), 10.0 + i * 4.2, 4.0, 13.4)
        s += prism_x([(GAP0 - 2, TZ0), (PLANTER_T, TZ0), (PLANTER_T, TZ1), (GAP0 - 0.5, TZ1 + PLANTER_T - GAP0 + 0.5), (GAP0 - 2, TZ1 + PLANTER_T - GAP0 + 0.5)],
                     *span(sx, 41.4, 45.2))                            # tongues
    s += box(WALL_L[1] - 0.5, LOCK_X + 4.2, 1.2, 4.0, BASE_T + 0.3, D - 1.5)      # block for the lock screw
    return s - (cyl_y(LOCK_X, -1, 5, LOCK_Z, LOCK_LIP / 2) + cyl_y(LOCK_X, -1, 3.2, LOCK_Z, 1.2) + cyl_y(LOCK_X, -1, LOCK_SEAT, LOCK_Z, 2.3))


# ================================================================== base
def base_outline(trim=SLIDE - 0.25):
    """Inside the skins' walls, and trimmed at the top. The arch hooks over this edge, which stops it at the height where its
    tongues pass the lugs, about SLIDE low. Then it swings flat and slides up."""
    o = outline(BASE_INSET)
    return o.intersection(affinity.translate(o, 0, -trim).union(rect(-60, 0, 60, YC - 10)))


def upright(corner, pts):
    x0, y0 = corner
    return [(x0 + 17.78 - by, y0 + bx) for bx, by in pts]


def veml_holes():
    return upright(VEML_XY, [(2.54, 2.54), (22.86, 2.54)])


def co2_holes():
    return [(CO2_XY[0] + dx, CO2_XY[1] + 3.5) for dx in (3.5, 18.5)]


def sgp_hole():
    return SGP_XY[0] + 8.0, SGP_XY[1] + 2.75


def clock_holes():
    return [(CLOCK_XY[0] + dx, CLOCK_XY[1] + 2.5) for dx in (3.0, 18.0)]


def jewel_holes():
    return [(x + dx, FY) for x in (-FX, FX) for dx in (-9.5, 9.5)]


def further_in(x, y):
    """Where the same corner hole sits on a perfboard drilled as Adafruit's page says."""
    return x + copysign(HOLE_PLAY, BX0 + BW / 2 - x), y + copysign(HOLE_PLAY, BY0 + BH / 2 - y)


def posts():
    """(x, y, top) of the 11 posts that take a screw in one place. The perfboard's four stand apart."""
    out = [(x, y, BASE_T + POST) for x, y in veml_holes() + clock_holes()]
    return out + [(x, y, BASE_T + POST_S) for x, y in [*co2_holes(), sgp_hole()]] + [(x, y, BASE_T + POST_J) for x, y in jewel_holes()]


def pilot(x, y, top, d=M2_HOLE, to=None):
    """A hole for a self-tapping screw, or a slot as far as `to`. It runs right through where little plastic would be left below it."""
    end = top - max(M2_DEEP, M2_LONG - 0.8 if top > BASE_T + 4 else 0)
    ends = [(x, y)] if to is None else [(x, y), to]
    return (Manifold.batch_hull([cyl(*p, end if end >= 0.8 else -1, top + 1, d / 2) for p in ends])
            + Manifold.batch_hull([cyl(*p, top - 0.35, top + 0.05, d / 2, d / 2 + 0.4) for p in ends]))


def lock_lug(x, y, d):
    """A block with a pilot hole in its underside, for the screw that locks the planter."""
    b = box(x - 3.7, x + 3.7, y, y + 7.0, BASE_T - 0.1, 12.6)
    return b - cyl_y(x, y - 1, y + 5.0, LOCK_Z, d / 2) - cyl_y(x, y - 0.05, y + 0.35, LOCK_Z, d / 2 + 0.4, d / 2)


def boot_key():
    """Reaches from two screws above the perfboard, past the XIAO, to a pad below the panel. Pushing the pad presses Boot."""
    x0, x1, y0, y1 = KEY_PAD
    z = KEY_Z
    s = box(-10.4, -0.6, 70.0, 90.4, z, z + KEY_T)                       # held at the top, springy below that
    s += box(-11.1, -2.9, 65.7, 70.5, z, z + 3.0) + box(-6.0, -2.9, 65.0, 66.0, z, z + 3.0)   # over the button, clear of the XIAO's pins
    s += box(-11.1, x1, y1 - 2.0, 75.0, z, 16.2)                         # stiff arm between the fuse and the XIAO
    s += box(x0, x1, y0, y1, z, z + 2.0)
    for x, y in KEY_HOLES:
        s -= cyl(x, y, z - 1, z + 9, 1.2)
    return s


def washer():
    """For the two air sensors, whose holes are too big for an M2 head."""
    return cyl(0, 0, 0, 1.0, 2.9) - cyl(0, 0, -1, 2, 1.2)


def base():
    o = base_outline()
    b = prism(o, 0, BASE_T)
    for sx in (-1, 1):
        b -= box(*span(sx, 24.0, 39.4), 40.0, GAP1, -1, 5)             # heat breaks behind the shadow gap
        b -= box(*span(sx, SEAM_X, R), GAP0 - SLIDE - 1.5, COLLAR_TOP + 0.4, -1, 5)     # room for the collar
        b -= box(*span(sx, SPRING_X[0] - 1.2, R), SPRING_Y[0], SPRING_Y[1] + 3.2, -1, 5) + cyl(sx * (SPRING_X[0] - 0.6), SPRING_Y[0], -1, 5, 0.6)
        b += spring(sx)                                                 # and it has room to give way
    b -= cyl(*TOP_SCREW, -1, 5, 2.25)
    x, y = LOW_SCREW
    b -= cyl(x, y - 1, -1, 5, 2.25) + cyl(x, y + 1, -1, 5, 2.25) + box(x - 2.25, x + 2.25, y - 1, y + 1, -1, 5)
    # strain relief: a saddle for the cable, and a curved tunnel behind it. The tie goes in and comes out at the front.
    b += box(-7.2, 7.2, 2.4, 9.0, BASE_T - 0.1, JACK_Z - 1.2) - cyl_y(0, 0, 10, JACK_Z, CABLE_R)
    b -= cyl_y(0, *TIE, JACK_Z, TIE_R[1]) - cyl_y(0, *TIE, JACK_Z, TIE_R[0])
    for sx in (-1, 1):
        b -= box(*span(sx, 3.8, 6.3), *TIE, JACK_Z - 2.0, D)

    b -= box(BX0, BX0 + BW, BY0, BY0 + BH + 0.2, UNDER, 5)              # room for the wires behind the perfboard

    # the service panel, the floor of the warm half. It steps back at the top, which leaves the air a way over the collar.
    panel = prism_x([(GAP1, BASE_T - 0.1), (45.0, BASE_T - 0.1), (45.0, 12.2), (45.8, 13.0), (45.8, D), (44.8, D), (44.8, 13.3), (GAP1, 11.5)], -SEAM_X, SEAM_X)
    panel = panel ^ inside(0.3, -1, D - FRONT - 0.3)
    for sx in (-1, 1):
        panel -= box(*span(sx, 42.1, 46.0), 42, 47, 11.4, D)            # the arch's tongues pass here, and the arch closes the corner
    panel -= box(KEY_PAD[0] - 0.5, 6.8, 42, 46, KEY_STOP, D)            # Boot key and plug. All these are open in front,
    panel -= box(*CLOCK_WIRES, 42, 46, BTOP + 0.2, D)                   # so a soldered board drops in with its wires.
    for wires in (CO2_WIRES, SGP_WIRES):
        panel -= box(*wires, 42, 46, 2.6, D)                            # stop these two with foam
    for sx in (-1, 1):
        panel -= box(*span(sx, 41.0, SEAM_X + 1), 42, PLANTER_T + 0.3, BASE_T, 4.5)     # the planter's tongues, under their lugs
    b += panel

    for x, y, top in posts():
        b += cyl(x, y, 0.5, top, 2.1 if (x, y) == sgp_hole() else 2.5)
    for x, y in HOLES:
        b += cyl(*np.add((x, y), further_in(x, y)) / 2, 0.5, BZ, 2.5)
    b += box(-10.6, -0.4, 86.2, 90.4, BASE_T - 0.1, KEY_Z) + box(-1.0, 1.0, 86.6, 90.4, BASE_T - 0.1, FORKS[0][3])   # carries the Boot key
    for x, y0, y1, floor in FORKS:                                      # the antenna's lead goes straight over the gap between the flowers
        b += box(x - 2.2, x + 2.2, y0, y1, BASE_T - 0.1, FORK_TOP) - box(x - 0.7, x + 0.7, y0 - 1, y1 + 1, floor, 20)
    x, y = CO2_XY
    b += box(x + 8.0, x + 14.0, y + 26.0, y + 29.0, BASE_T - 0.1, BASE_T + POST_S)      # under the CO2 board's plug
    x, y = SGP_XY
    b += box(x + 0.6, x + 6.2, y + 0.3, y + 2.1, BASE_T - 0.1, BASE_T + POST_S)         # the air quality board rests on its lower edge
    b += box(x + 6.0, x + 10.4, y + 0.4, y + 4.7, BASE_T - 0.1, BASE_T + POST_S)        # and round its hole. The rest of its back has parts on it.
    for x0 in (x - 1.25, x + 11.25):
        b += box(x0, x0 + 1.0, y + 1.0, y + 9.0, BASE_T - 0.1, BASE_T + POST_S + BOARD)  # and cannot turn
    x, y = CLOCK_XY
    b += box(x, x + 21.0, y + 1.0, y + 21.2, BASE_T - 0.1, BASE_T + POST - 0.9)         # walls in the coin cell
    b -= box(x + 1.0, x + 20.0, y + 4.0, y + 20.2, BASE_T, D) + box(x - 1, x + 22, y + 20.0, y + 22, BASE_T + 3.3, D)   # and leaves room for the joints
    for x, y, top in posts() + [(x, y, KEY_Z) for x, y in KEY_HOLES]:
        b -= pilot(x, y, top)
    for x, y in HOLES:
        b -= pilot(x, y, BZ, to=further_in(x, y))
    b += prism(text('BOOT', -12.4, 31.0, cap=3.0, width=0.8), BASE_T - 0.1, BASE_T + 0.6)
    b += box(*ANT, BASE_T - 0.1, 13.5)                                  # antenna pad
    for sx in (-1, 1):
        b += prism_x(lug_yz(LOW_T[1], LOW_T[1] + 4.0), *span(sx, 42.0, 45.6))
        b += (prism_x(lug_yz(UP_T[1], UP_T[1] + 4.5), *span(sx, 1, 60)) ^ ring_part(sx, 39.0, 45.4, 0, 20)) ^ prism(base_outline(SLIDE), 0, 20)
        b += prism_x(lug_yz(PLANTER_T, 45.0), *span(sx, 41.2, SEAM_X))
    b += lock_lug(LOCK_X, LOCK_Y, M2_HOLE)
    return b


# ================================================================== light parts
def liner(x=None, squeezed=True):
    """A white C-ring. It springs against the arch's ring, holds the mask up and keeps the glow white."""
    outer = (RING_ID - 0.1 if squeezed else LINER_OPEN) / 2
    slit = LINER_SLIT - (0 if not squeezed else pi * (LINER_OPEN - RING_ID + 0.1))
    z0, z1 = (BASE_T + 6.2, D - WINDOW - MASK - 0.15)
    a = cyl(0, 0, z0, z1, outer) - cyl(0, 0, 0, 40, outer - LINER_T) - box(-slit / 2, slit / 2, -20, 0, 0, 40)
    return a if x is None else a.translate((x, FY, 0))


def mask(kind, x=0.0, y=0.0):
    a = cyl(x, y, D - WINDOW - MASK, D - WINDOW, MASK_D / 2) - prism(flower(kind, x, y), 0, 40)
    return a - box(x - 0.8, x + 0.8, y - 17, y - MASK_D / 2 + 0.7, 0, 40)   # a nick that marks the bottom


# ================================================================== fit test
def fit_test():
    """Small prints that settle the fits before the real parts. Each is drawn as it lies on the plate."""
    window = box(0, 66, 0, 20, 0, FRONT)
    for i, t in enumerate((0.4, 0.6, 0.8, 1.0)):
        x = 9 + 16 * i
        window -= box(x - 6, x + 6, 6.5, 18.5, t, 9)
        window += prism(text(str(round(t * 10)), x, 3.2, cap=3.6, width=0.9), FRONT - 0.1, FRONT + 0.6)
    area = box(28, 60, GAP1, 62, -1, 40)
    lug = (base() ^ area).translate((-28, -GAP1, 0))
    tongue = face_down(arch_skin() ^ area)
    x0, y0, z0, *_ = tongue.bounding_box()
    tongue = tongue.translate((-x0, -y0, -z0))
    posts_ = box(0, 48, -1.5, 26, 0, BASE_T)
    for i, d in enumerate((M2_HOLE - 0.2, M2_HOLE, M2_HOLE + 0.2)):
        x = 8 + 16 * i
        posts_ += cyl(x, 7, BASE_T - 0.1, BASE_T + POST, 2.5)
        posts_ -= pilot(x, 7, BASE_T + POST, d)
        posts_ += prism(text(str(round(d * 10)), x, 1.8, cap=3.6, width=0.8, gap=2.2), BASE_T - 0.1, BASE_T + 0.6)
        posts_ += lock_lug(x, 16, d)                                    # the same hole lying down
    return {'fit-windows': window, 'fit-lug': lug, 'fit-tongue': tongue, 'fit-screws': posts_}


# ================================================================== files
def face_down(s):
    return s.rotate((0, 180, 0)).translate((0, 0, D))


def on_plate(s, down='back'):
    """Turned the way it prints, centred, and standing on z = 0."""
    if down == 'front':
        s = face_down(s)
    x0, y0, z0, x1, y1, _ = s.bounding_box()
    return s.translate((-(x0 + x1) / 2, -(y0 + y1) / 2, -z0))


def mesh(s):
    """Triangles in one fixed order, so the same shape always gives the same file."""
    assert s.status() == Error.NoError and s.volume() > 0
    m = s.to_mesh()
    v, f = np.round(np.asarray(m.vert_properties, float)[:, :3], 5) + 0.0, np.asarray(m.tri_verts, np.int64)
    v, index = np.unique(v, axis=0, return_inverse=True)
    f = index.reshape(-1)[f]
    f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]
    k = f.argmin(1)
    f = np.stack([f[np.arange(len(f)), (k + i) % 3] for i in range(3)], 1)
    f = f[np.lexsort((f[:, 2], f[:, 1], f[:, 0]))]
    t = trimesh.Trimesh(v, f, process=False)
    assert t.is_watertight and t.is_winding_consistent and t.volume > 0
    return t


def write_stl(path, t):
    tri = t.vertices[t.faces]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    size = np.linalg.norm(n, axis=1, keepdims=True)
    n = n / np.where(size > 0, size, 1)
    row = np.zeros(len(tri), np.dtype([('v', '<f4', 12), ('a', '<u2')]))
    row['v'] = np.concatenate([n[:, None], tri], 1).reshape(-1, 12) + 0.0
    path.write_bytes(b'Clover v2'.ljust(80, b' ') + struct.pack('<I', len(tri)) + row.tobytes())


def write_3mf(path, items):
    """items: [(name, [(part name, mesh, (colour name, #RRGGBB)), ...], x, y)]. Meshes in one item share its axes."""
    colors = []
    for _, bodies, _, _ in items:
        colors += [c for _, _, c in bodies if c not in colors]
    out = ['<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
           '<metadata name="Title">Clover v2</metadata><resources><basematerials id="1">',
           *(f'<base name="{n}" displaycolor="{c}"/>' for n, c in colors), '</basematerials>']
    build, k = [], 2
    for name, bodies, x, y in items:
        ids = []
        for part, t, color in bodies:
            out.append(f'<object id="{k}" type="model" name="{part}" pid="1" pindex="{colors.index(color)}"><mesh><vertices>')
            out += ['<vertex x="%.5f" y="%.5f" z="%.5f"/>' % tuple(v) for v in t.vertices]
            out.append('</vertices><triangles>')
            out += ['<triangle v1="%d" v2="%d" v3="%d"/>' % tuple(f) for f in t.faces]
            out.append('</triangles></mesh></object>')
            ids.append(k)
            k += 1
        if len(ids) > 1:
            out.append(f'<object id="{k}" type="model" name="{name}"><components>' + ''.join(f'<component objectid="{i}"/>' for i in ids) + '</components></object>')
            ids = [k]
            k += 1
        build.append(f'<item objectid="{ids[0]}" transform="1 0 0 0 1 0 0 0 1 {PLATE + x:g} {PLATE + y:g} 0"/>')
    out += ['</resources><build>', *build, '</build></model>']
    with ZipFile(path, 'w', ZIP_DEFLATED) as z:
        for name, data in (
            ('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
            ('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
            ('3D/3dmodel.model', ''.join(out)),
        ):
            info = ZipInfo(name, (1980, 1, 1, 0, 0, 0))            # a fixed date keeps the file identical
            info.create_system = 3
            z.writestr(info, data, ZIP_DEFLATED)
    model = lib3mf.get_wrapper().CreateModel()
    reader = model.QueryReader('3mf')
    reader.SetStrictModeActive(True)
    reader.ReadFromFile(str(path))
    assert reader.GetWarningCount() == 0
    it = model.GetMeshObjects()
    while it.MoveNext():
        assert it.GetCurrentMeshObject().IsManifoldAndOriented()


class Kit:
    """Every part of one housing, in the axes above."""

    def __init__(self, name=None, art=None, petals=PETALS):
        self.petals = tuple(petals)
        self.art = art_shapes(art, name)
        self.base = base()
        self.arch = arch_skin()
        self.planter = planter_skin()
        self.key = boot_key()
        self.liners = [liner(-FX), liner(FX)]
        self.masks = [mask(k, x, FY) for k, x in zip(self.petals, (-FX, FX))]
        self.inlay, self.body = {}, {}
        for n, skin in (('arch', self.arch), ('planter', self.planter)):
            shape = self.art[n]
            if shape.is_empty:
                self.body[n] = skin
                continue
            block = prism(shape, D - INLAY, D + 1)
            self.inlay[n] = skin ^ block
            self.body[n] = skin - block

    def solids(self):
        """The assembled housing by name."""
        return {'base': self.base, 'arch skin': self.arch, 'planter skin': self.planter,
                'left liner': self.liners[0], 'right liner': self.liners[1], 'left mask': self.masks[0], 'right mask': self.masks[1], 'Boot key': self.key}


def prints(kit):
    """File name: solid as it lies on the plate. Every shape of mask is included."""
    out = {'base': on_plate(kit.base), 'arch-plain': on_plate(kit.arch, 'front'), 'planter-plain': on_plate(kit.planter, 'front'),
           'boot-key': on_plate(kit.key), 'washer': on_plate(washer()), 'liner': on_plate(liner(squeezed=False))}
    out.update({f'mask-{k}': on_plate(mask(k)) for k in PETAL})
    out.update(fit_test())
    return out


def generate(out=HERE, name=None, art=None, petals=PETALS, quiet=False):
    kit = Kit(name, art, petals)
    (out / 'stl').mkdir(parents=True, exist_ok=True)
    parts = {k: mesh(s) for k, s in prints(kit).items()}
    for k, t in parts.items():
        write_stl(out / 'stl' / f'{k}.stl', t)
        if not quiet:
            print('%-16s %6.1f x %6.1f x %5.1f mm  %6.2f cm3' % (k, *t.extents, t.volume / 1000))
    small = [('Boot key', 'boot-key', 52, 0)] + [('Washer', 'washer', 52, y) for y in (-52, -42, -32)]
    write_3mf(out / 'Base.3mf', [(n, [(f'{n}, PETG', parts[k], WHITE)], x, y) for n, k, x, y in [('Base', 'base', -10, 0)] + small])
    for skin, color, plain in (('arch', SKIN_COLOR, 'arch-plain'), ('planter', PLANTER_COLOR, 'planter-plain')):
        if skin in kit.inlay:
            x0, y0, z0, x1, y1, _ = face_down(getattr(kit, skin)).bounding_box()
            move = (-(x0 + x1) / 2, -(y0 + y1) / 2, -z0)
            bodies = [(f'{skin.title()}, {color[0]}', mesh(face_down(kit.body[skin]).translate(move)), color),
                      (f'{skin.title()} inlay, {ART_COLOR[0]}', mesh(face_down(kit.inlay[skin]).translate(move)), ART_COLOR)]
        else:
            bodies = [(f'{skin.title()}, {color[0]}', parts[plain], color)]
        write_3mf(out / f'{skin.title()}.3mf', [(skin.title(), bodies, 0, 0)])
    lights = [('Liner', [('Liner', parts['liner'], WHITE)], x, 22) for x in (-22, 22)]
    lights += [(f'Mask {k}', [(f'Mask {k}', parts[f'mask-{k}'], WHITE)], x, -22) for k, x in zip(kit.petals, (-22, 22))]
    write_3mf(out / 'Flower-lights.3mf', lights)
    spots = {'fit-windows': (-33, 14), 'fit-screws': (-24, -20), 'fit-lug': (34, -20), 'fit-tongue': (38, 14)}
    write_3mf(out / 'Fit-test.3mf', [(k, [(k, parts[k], WHITE)], *spots[k]) for k in spots])
    return kit


def load_art(path):
    spec = importlib.util.spec_from_file_location('clover_art', path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    if not callable(getattr(module, 'artwork', None)):
        sys.exit(f'{path} must define artwork(clover).')
    return module


def main():
    p = ArgumentParser(description=__doc__.split('\n')[0])
    p.add_argument('--name', help='a name or date, inlaid on the planter')
    p.add_argument('--petals', nargs=2, choices=list(PETAL), metavar=('LEFT', 'RIGHT'), help='flower shapes: ' + ', '.join(PETAL))
    p.add_argument('--art', type=Path, help='a Python file with your own artwork')
    p.add_argument('--out', type=Path, help='output folder (default: the art file\'s folder, or this one)')
    a = p.parse_args()
    module = load_art(a.art.resolve()) if a.art else None
    out = (a.out or (a.art.parent if a.art else HERE)).resolve()
    if out == HERE and (a.name or a.petals or a.art):
        sys.exit('Choose a folder with --out, so your files stay apart from the plain kit.')
    generate(out, a.name or getattr(module, 'NAME', None), module.artwork(sys.modules[__name__]) if module else None,
             a.petals or getattr(module, 'PETALS', PETALS))


if __name__ == '__main__':
    main()
