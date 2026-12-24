"""The pictures for the lists: each part, printed part and tool by itself."""
from math import cos, pi, radians, sin

from manifold3d import CrossSection, Manifold

import facts as f
from lines import DARK, MID, PLAIN, TABLE, WARM, Camera, Style, INK, draw
from models import add, ball, box, ceramic, chip, cyl, cyl_n, cyl_x, cyl_y, e, electrolytic, fuse, headers, jewel, moved, perfboard, real, resistor, rod, rounded, screw, sensor, smooth, styled, wire, xiao

BLACKISH = Style((112, 120, 117), INK, .38, .18, .7)
ORANGE = Style((244, 178, 120), INK, .38, .18, .75)
WHITE = Style((255, 255, 255), INK, .38, .18, .86)
BLUE = Style((176, 200, 230), INK, .38, .18, .75)
LOW = Camera((-0.3, -0.9, .62))


def flat(points, z0, z1, soft=0.0):
    c = CrossSection([points])
    if c.area() < 0:
        c = CrossSection([points[::-1]])
    if soft:
        c = c.offset(-soft, quality=20).offset(soft, quality=20)
    return Manifold.extrude(c, z1 - z0).translate((0, 0, z0))


def loose_antenna(x=0, y=0, z=0):
    lead = wire([(x + 16, y + 10, z + 1), (x + 20, y + 15, z + 1), (x + 30, y + 14, z + 1), (x + 25, y + 5, z + 1), (x + 24, y - 6, z + 1), (x + 10, y - 16, z + 1), (x - 6, y - 15, z + 1)], .55, 12)
    return [(box(x - 20, x + 20, y - 10, y + 10, z, z + .5), WARM), (box(x + 12, x + 19, y + 11 - 3, y + 11, z + .5, z + 1.4), MID), (lead, DARK), (cyl_n(x - 6, y - 15, z + .2, z + 1.8, 1.7, 22), MID)]


def strip(x, y, z):
    """Seven header pins, lying on their side."""
    bars = [box(x - 6, x + 5.6, y + 2.54 * i - .32, y + 2.54 * i + .32, z + .95, z + 1.6) for i in range(7)]
    return [(box(x - 0, x + 2.5, y - 1.27, y + 16.5, z, z + 2.5), DARK), (add(bars), MID)]


def coil(style):
    rings = []
    for k in range(4):
        r, z = 13 + (k % 2) * 1.2, .8 + k * 1.35
        rings.append(wire([(r * cos(a), r * sin(a), z) for a in (i * pi / 24 for i in range(49))], .8, 12, soft=False))
    end = wire([(13, 0, 6), (15, -8, 6), (22, -13, 4), (30, -12, 1.5)], .8, 12)
    return [(add([*rings, end]), style), (rod((30, -12, 1.5), (33.5, -11.4, 1.3), .35, 12), MID)]


def usb_plug(x, y, z, s=1):
    """A plug lying down, pointing to +x or -x."""
    body = Manifold.batch_hull([cyl_x(min(x, x + s * 20), max(x, x + s * 20), y + d, z + 3, 3) for d in (-2.6, 2.6)])
    tip = Manifold.batch_hull([cyl_x(min(x + s * 20, x + s * 26.5), max(x + s * 20, x + s * 26.5), y + d, z + 3, 1.2) for d in (-3, 3)])
    return [(body, PLAIN), (tip, MID)]


def charger():
    body = rounded(-18, 18, -16, 16, 0, 26, 5)
    prongs = add(box(-7 + s * 0 + d - .8, -7 + d + .8, 12, 32, 10, 16) for s in (0,) for d in (0, 14))
    cable = wire([(-16, -4, 5), (-30, -8, 3), (-34, -30, 3), (-10, -36, 3), (14, -30, 3), (22, -40, 3)], 1.7, 14)
    return [(body, PLAIN), (prongs, MID), (cable, PLAIN), *usb_plug(22, -40, 0)]


def anchor():
    a = Manifold.cylinder(30, 2.4, 3.2, 24).rotate((0, 90, 0)) + cyl_x(28, 30, 0, 0, 4.6)
    a -= box(-2, 20, -.4, .4, -5, 5)
    ribs = add(Manifold.cylinder(2.2, 2.6 + .03 * x, 3.4 + .03 * x, 24).rotate((0, 90, 0)).translate((x, 0, 0)) for x in (3, 7, 11, 15, 19, 23))
    return a + (ribs - box(-2, 20, -.4, .4, -5, 5))


def wall_screw(x=0, y=0, z=0):
    s = screw(0, 0, 0, 32, 4.0, 2.1)[0][0]
    return s.rotate((0, 90, 0)).translate((x, y, z))


def cable_tie():
    band = wire([(0, 0, 1), (24, 3, 1), (48, -2, 1), (72, 4, 1)], .9, 12).scale((1, 1.5, .8))
    return [(band, DARK), (box(70, 76, 3, 9, 0, 4) - box(71.5, 74, 1, 11, 1.2, 2.8), DARK)]


def cover():
    half = Manifold.batch_hull([cyl_x(0, 70, 0, 0, 7), cyl_x(0, 70, 0, 0, 6.9)]) ^ box(0, 70, -10, 10, 0, 10)
    return [(half - (Manifold.batch_hull([cyl_x(-1, 71, 0, 0, 5.6), cyl_x(-1, 71, 0, 0, 5.5)]) ^ box(-1, 71, -10, 10, .8, 10)), WHITE),
            (wire([(-34, -6, 2.2), (-14, 0, 2.2), (0, 0, 2.2), (68, 0, 2.2)], 2, 14), MID)]


def spool():
    flange = cyl_n(0, 0, 0, 3, 34, 64) - cyl_n(0, 0, -1, 5, 9, 36)
    return [(flange, MID), (cyl_n(0, 0, 3, 22, 28, 64) - cyl_n(0, 0, 2, 23, 9, 36), WHITE), (flange.translate((0, 0, 22)), MID)]


def print_(solid, down='back'):
    return [(e.on_plate(solid, down), WHITE)]


def cable_plug(x, y, z):
    return [(box(x, x + 6, y - 5, y + 5, z, z + 3), WHITE)]


def four(points, r=.6, gap=1.25, styles=(DARK, DARK, DARK, DARK)):
    return [(wire([(x, y + (i - 1.5) * gap, z) for x, y, z in points], r, 12), s) for i, s in enumerate(styles)]


def qt():
    return cable_plug(-6, 0, 0) + four([(0, 0, 1.5), (14, 6, 1.5), (30, -8, 1.5), (46, 2, 1.5), (60, 0, 1.5)]) + [(box(60, 66, -5, 5, 0, 3), WHITE)]


def co2():
    x0, y0 = e.CO2_XY
    x, y, z = x0 + 11, y0 + 32, e.BASE_T + e.POST_S + 3.6
    legs = [(wire([(x + (i - 1.5) * 1.5, y + 1, z), (x + (i - 1.5) * 1.7, y + 14, z), (x + 14 + (i - 1.5) * 1.7, y + 24, z), (x + 34, y + 26 + (i - 1.5) * 1.7, z)], .65, 12), DARK) for i in range(4)]
    return [*sensor('CO2'), (box(x - 5, x + 5, y - 7.4, y + 2.4, z - 2, z + 2.4), WHITE), *legs]


def nfc():
    ring = [cyl_n(0, 0, .3, .5, r, 48) - cyl_n(0, 0, 0, 1, r - .7, 48) for r in (10, 8, 6)]
    return [(cyl_n(0, 0, 0, .4, 12.5, 48), WHITE), (add(ring), WARM), (box(-1.2, 1.2, -1.2, 1.2, .3, .9), DARK)]


def cell(x=0, y=0, z=0):
    plus = box(x - 2, x + 2, y - .5, y + .5, z + 2, z + 2.15) + box(x - .5, x + .5, y - 2, y + 2, z + 2, z + 2.15)
    return [(cyl_n(x, y, z, z + .5, 5.4, 40) + cyl_n(x, y, z + .5, z + 2.0, 6.25, 48), PLAIN), (plus, DARK)]


# ------------------------------------------------------------------ tools
def iron(x=0, y=0, z=8, turn=0):
    grip = Manifold.batch_hull([cyl_x(40, 44, 0, 0, 6.5), cyl_x(100, 104, 0, 0, 8)])
    s = [(grip, BLACKISH), (cyl_x(36, 40, 0, 0, 8.5), MID), (cyl_x(10, 36, 0, 0, 3), PLAIN),
         (Manifold.cylinder(10, .4, 2.2, 24).rotate((0, 90, 0)), MID), (wire([(104, 0, 0), (118, 0, -3), (130, 10, -5), (150, 6, -5)], 2.2, 14), BLACKISH)]
    return moved(s, x, y, z, turn=(0, 0, turn))


def solder():
    return [(cyl_n(0, 0, 0, 2, 13, 48), MID), (cyl_n(0, 0, 2, 16, 10.5, 48), PLAIN), (cyl_n(0, 0, 16, 18, 13, 48) - cyl_n(0, 0, 15, 20, 4, 30), MID),
            (wire([(10, 0, 9), (17, -8, 6), (26, -10, 2), (36, -7, 1)], .7, 12), PLAIN)]


def pliers(jaw, handle=BLACKISH):
    grips = [wire([(s * 3, -4, 4), (s * 11, -22, 4), (s * 12, -50, 4), (s * 8, -72, 4)], 4, 18) for s in (-1, 1)]
    return [(grips[0], handle), (grips[1], handle), (jaw, PLAIN), (cyl_n(0, 0, 0, 9.4, 5, 30), MID)]


def cutters():
    return pliers(flat([(-9, -5), (9, -5), (10, 6), (1.2, 21), (0.25, 21), (0.25, 5), (-.25, 5), (-.25, 21), (-1.2, 21), (-10, 6)], 1, 8))


def strippers():
    jaw = flat([(-9, -5), (9, -5), (9, 30), (.25, 32), (.25, 4), (-.25, 4), (-.25, 32), (-9, 30)], 2, 7)
    return pliers(jaw - add(cyl_n(0, y, 0, 9, r, 18) for y, r in ((10, 2.0), (16, 1.6), (21.5, 1.2), (26.5, .9))))


def goggles():
    rim = [Manifold.batch_hull([cyl_n(x + d, 0, 0, 9, 14, 40) for d in (-6, 6)]) - Manifold.batch_hull([cyl_n(x + d, 0, 2, 12, 11.8, 40) for d in (-6, 6)]) for x in (-22, 22)]
    arms = [wire([(s * 40, 0, 4), (s * 42, 12, 4), (s * 40, 60, 3), (s * 38, 74, 0)], 2, 14) for s in (-1, 1)]
    return [(add(rim), MID), (add(arms), BLACKISH)]


def meter(sign=True):
    body = rounded(-20, 20, -36, 36, 0, 14, 5)
    screen = box(-14, 14, 14, 30, 14, 14.5)
    dial = cyl_n(0, -6, 14, 17, 11, 40)
    s = [(body, BLACKISH), (screen, WHITE), (dial, MID), (box(-1.2, 1.2, -5, 5, 17, 18), BLACKISH), (add(cyl_n(x, -28, 13, 15.5, 3, 24) for x in (-9, 9)), WHITE)]
    for side in (-1, 1):
        s += [(wire([(side * 9, -28, 15), (side * 14, -44, 8), (side * 34, -44, 2), (side * 38, -20, 2)], 1.3, 14), DARK if side < 0 else ORANGE),
              (rod((side * 38, -20, 2.6), (side * 38, 12, 2.6), 2.6, 18), DARK if side < 0 else ORANGE), (rod((side * 38, 12, 2.6), (side * 38, 22, 2.6), .6, 12), PLAIN)]
    return s


def pen():
    return [(cyl_x(0, 60, 0, 4, 4), WHITE), (Manifold.cylinder(8, 1.2, 3.4, 24).rotate((0, 90, 0)).translate((-8, 0, 4)), MID), (cyl_x(-10, -8, 0, 4, 1.0), BLACKISH), (cyl_x(52, 80, 0, 4, 4.6), BLACKISH)]


def tweezers():
    arm = lambda s: Manifold.batch_hull([box(-40, -38, s * 1.0 - .5, s * 1.0 + .5, 3, 5), box(-4, 0, s * 8 - 1, s * 8 + 1, 1, 7)]) + Manifold.batch_hull([box(-4, 0, s * 8 - 1, s * 8 + 1, 1, 7), box(38, 44, s * 1.5 - 1, s * 1.5 + 1, 0, 8)])
    return [(arm(1), MID), (arm(-1), MID)]


def data_cable():
    return [*usb_plug(-24, 0, 0, -1), (wire([(-24, 0, 3), (-8, 2, 3), (6, 14, 3), (20, 2, 3), (32, -10, 3), (44, 0, 3)], 1.8, 14), PLAIN), *usb_plug(44, 0, 0)]


def laptop():
    deck = rounded(-46, 46, -32, 32, 0, 4, 4)
    keys = add(box(-38 + 7 * i, -33 + 7 * i, 18 - 7 * j, 23 - 7 * j, 3.9, 4.5) for i in range(11) for j in range(4))
    lid = rounded(-46, 46, 0, 60, 0, 3, 4)
    glass = box(-41, 41, 5, 56, 2.9, 3.4)
    up = [(lid, MID), (glass, WHITE)]
    return [(deck, MID), (keys, WHITE), (box(-13, 13, -28, -12, 3.9, 4.3), WHITE), *moved([(s.rotate((72, 0, 0)), st) for s, st in up], 0, 33, 3)]


def screwdriver():
    grip = Manifold.batch_hull([cyl_x(0, 3, 0, 5, 3.6), cyl_x(8, 34, 0, 5, 5), cyl_x(38, 40, 0, 5, 3.6)])
    return [(grip - add(cyl_x(-1, 41, 5.6 * cos(a), 5 + 5.6 * sin(a), 1.2) for a in (i * pi / 3 for i in range(6))), ORANGE), (cyl_x(-44, 0, 0, 5, 1.4), PLAIN),
            (Manifold.cylinder(4, .4, 1.4, 4).rotate((0, 90, 0)).translate((-48, 0, 5)), MID)]


def drill():
    body = cyl_y(0, -30, 26, 60, 13) + cyl_y(0, 26, 38, 60, 8)
    grip = Manifold.batch_hull([box(-9, 9, -26, -6, 48, 56), box(-9, 9, -34, -14, 8, 12)])
    pack = box(-12, 12, -44, -4, 0, 10)
    return [(body, ORANGE), (grip, BLACKISH), (pack, MID), (cyl_y(0, 38, 64, 60, 1.8), PLAIN)]


def printer():
    base = rounded(-36, 36, -30, 30, 0, 12, 4)
    posts = add(box(x - 3, x + 3, 14, 22, 12, 92) for x in (-32, 32)) + box(-35, 35, 14, 22, 86, 94)
    return [(base, BLACKISH), (posts, MID), (box(-26, 26, -26, 26, 14, 17), WHITE), (box(-32, 32, 8, 14, 54, 60), MID), (box(-9, 9, -2, 12, 42, 64), BLACKISH), (Manifold.cylinder(8, .8, 4, 20).translate((0, 5, 34)), MID)]


def thermometer():
    return [(rounded(-14, 14, -22, 22, 0, 9, 4), WHITE), (box(-10, 10, 2, 16, 9, 9.4), MID), (wire([(0, -22, 4), (4, -34, 3), (22, -36, 2), (30, -20, 2)], .9, 12), DARK), (rod((30, -20, 2), (30, -4, 2), 1.6, 16), PLAIN)]


def small(pieces, by=TABLE, size=(26, 20)):
    s = draw(styled(pieces), by, width=size[0], height=size[1])
    return s


ICONS = {
    f.XIAO: lambda: moved(xiao(plug=False, z=2), 10, -62, 0) + loose_antenna(-28, 10, 0) + strip(32, -13, 0) + strip(48, -13, 0),
    f.BOARD: lambda: [(perfboard(), PLAIN)],
    f.CO2: co2, f.JEWEL: lambda: jewel(0, 0, 0), f.LIGHT: lambda: sensor('Light'), f.QT: qt,
    f.CHIP: lambda: chip(), f.FUSE: lambda: fuse(e.BTOP - 11),
    f.R330: lambda: resistor('330', e.BTOP - 7), f.R10K: lambda: resistor('10k', e.BTOP - 7), f.R47K: lambda: resistor('47k', e.BTOP - 7), f.R100K: lambda: resistor('100k', e.BTOP - 7),
    f.C100N: lambda: ceramic('100 nF, small', e.BTOP - 6), f.C100U: lambda: electrolytic(e.BTOP - 7),
    f.ORANGE: lambda: coil(ORANGE), f.BLACK: lambda: coil(BLACKISH), f.WHITE: lambda: coil(WHITE), f.BLUE: lambda: coil(BLUE),
    f.CHARGER: charger, f.M2: lambda: screw(0, 0, 0), f.WALL_SCREW: lambda: [(wall_screw(0, 0, 4), PLAIN), (anchor().translate((-36, -14, 4)), WHITE)],
    f.TIE: cable_tie, f.FOAM: lambda: [(rounded(-18, 18, -10, 10, 0, 5, 1.5), BLACKISH)], f.COVER: cover, f.FILAMENT: spool,
    f.P_BASE: lambda: print_(KIT.base), f.P_KEY: lambda: print_(KIT.key), f.P_WASHER: lambda: print_(e.washer()),
    f.P_ARCH: lambda: [(KIT.body['arch'], WHITE), (KIT.inlay['arch'], MID)], f.P_PLANTER: lambda: [(KIT.planter, WHITE)],
    f.P_LINER: lambda: print_(e.liner(squeezed=False)), f.P_MASK: lambda: print_(e.mask(KIT.petals[0])),
    f.AIR: lambda: sensor('Air'), f.CLOCK: lambda: sensor('Clock'), f.CELL: cell, f.NFC: nfc,
}
KIT = e.Kit()
TOOLS = {
    'iron': (iron, 'Soldering iron', 'Fine tip, a stand, adjustable heat'), 'solder': (solder, 'Solder, solder wick', 'For electronics, with flux inside, 0.6 to 0.8 mm. The wick removes solder.'),
    'cutters': (cutters, 'Side cutters', 'Small ones'), 'strippers': (strippers, 'Wire strippers', 'For 26 AWG wire'),
    'tweezers': (tweezers, 'Tweezers', 'For small hot parts. Small pliers do too.'),
    'goggles': (goggles, 'Eye protection', ''), 'meter': (meter, 'Multimeter', 'It must beep when its tips touch'),
    'pen': (pen, 'Silver or white pen', 'The perfboard is black'), 'cable': (data_cable, 'USB-C data cable', 'For the computer. Many cables only charge.'),
    'laptop': (laptop, 'Computer', 'Windows, Mac or Linux'), 'driver': (screwdriver, 'Small screwdriver', 'It has to fit the M2 screws'),
    'drill': (drill, 'Drill and screwdriver', 'For the two wall screws'), 'printer': (printer, '3D printer', 'Or a printing service or a library'),
    'probe': (thermometer, 'Thermometer', 'With a probe, for the bench test'),
}
_kept = {}


def icon(what, w=26, h=20):
    if (what, w, h) not in _kept:
        pieces = ICONS[what]() if what in ICONS else TOOLS[what][0]()
        _kept[what, w, h] = small(pieces, size=(w, h)).svg()
    return _kept[what, w, h]
