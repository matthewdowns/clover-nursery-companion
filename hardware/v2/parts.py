"""Stand-ins for the real parts, in the housing's axes: the perfboard, sensors, lights, plug, cables and screws.

Sizes come from data sheets and board files, not from parts in hand. check.py and preview.py use them."""
from manifold3d import OpType

from enclosure import (ANT, BASE_T, BH, BTOP, BW, BX0, BY0, BZ, FX, FY, HOLES, JACK_Z, LOCK_SEAT, LOCK_X, LOCK_Z, LOW_SCREW, BOARD,
                       POST_J, POST_S, SENSOR_L, SENSOR_R, TOP_SCREW, VEML_XY, Manifold, box, cyl, cyl_y, upright)

COLS = 'ABCDEFGHIJKLMNOPQRST'
# Perfboard parts: (side, x0, x1, y0, y1, height above that side, lift off the board, holes)
PERF = {
    'USB-C 6050': ('top', -10.2, 10.2, 45.5, 59.7, 3.3, 0, ''),
    'fuse MF-R110': ('top', -8.7, 5.3, 60.28, 69.18, 3.0, 0, ''),
    'switch 2810': ('bottom', 10.16, 25.4, 45.68, 60.92, 3.6, 2.5, 'M5 M4 M3 R5 R4 R3'),
    'diode 5382': ('top', 24.14, 31.74, 50.76, 63.46, 4.6, 2.5, 'S2 S6 T2 T6'),
    'XIAO USB jack': ('top', 29.55, 31.05, 70.4, 79.4, 6.9, 2.5, ''),
    'XIAO ESP32-C5': ('top', 8.55, 29.55, 65.99, 83.79, 6.9, 2.5, 'S8 R8 Q8 P8 O8 N8 M8 S14 R14 Q14 P14 O14 N14 M14'),
    'status LED': ('top', 13.61, 19.41, 46.6, 55.6, 5.8, 0, ''),
    'button 1489': ('top', -16.97, -10.97, 47.0, 51.3, 3.5, 0, ''),
    '47 uF': ('top', -20.28, -15.28, 54.4, 65.6, 5.2, 0, ''),
    'TVS SA5.0A': ('top', -11.42, -3.82, 70.55, 74.15, 3.6, 0, ''),
    '100k': ('top', -12.33, -10.53, 65.6, 68.9, 2.0, 0, ''),
    '47k': ('top', -14.87, -13.07, 65.6, 68.9, 2.0, 0, ''),
    '74AHCT14': ('top', -13.57, 5.95, 75.5, 81.9, 4.6, 0, ''),
    '10k': ('top', 2.1, 5.5, 71.45, 73.25, 2.0, 0, ''),
    '330R': ('top', -17.41, -15.61, 73.2, 76.6, 2.0, 0, ''),
    '470R red': ('bottom', 13.07, 14.87, 63.1, 66.4, 2.6, 0.6, ''),
    '100R green': ('bottom', 17.3, 18.3, 63.1, 66.4, 2.6, 0.6, ''),
    '100R blue': ('bottom', 19.8, 20.8, 63.1, 66.4, 2.6, 0.6, ''),
    '100 nF at buffer': ('bottom', 3.8, 6.4, 72.3, 74.9, 4.0, 0.6, ''),
    '100 nF at D0': ('bottom', -15.2, -12.7, 64.7, 69.8, 4.0, 0.6, ''),
}
JEWEL_LEDS = [(0, 0, 0), (0, 8, 0), (6.9, 4, 300), (6.9, -4, 240), (0, -8.2, 180), (-6.9, -4, 120), (-6.9, 4, 60)]   # x, y, turn


def hole(k):
    return BX0 + 5.87 + 2.54 * COLS.index(k[0]), BY0 + 3.49 + 2.54 * (int(k[1:]) - 1)


def qt_board(corner, z):
    x0, y0 = corner
    b = box(x0, x0 + 17.78, y0, y0 + 25.4, z, z + BOARD)
    for y in (y0, y0 + 25.4 - 4.25):
        b += box(x0 + 5.89, x0 + 11.89, y, y + 4.25, z + BOARD, z + BOARD + 3.0)
    for x, y in upright(corner, [(2.54, 2.54), (22.86, 2.54), (2.54, 15.24), (22.86, 15.24)]):
        b -= cyl(x, y, 0, 40, 1.25)
    return b


def qt_plug(corner, z, up=True):
    y0, y1 = (corner[1] + 23.4, corner[1] + 30.4) if up else (corner[1] - 5.0, corner[1] + 2.0)
    return box(corner[0] + 5.89, corner[0] + 11.89, y0, y1, z + BOARD, z + BOARD + 3.0)


def m2_screw(x, y, z):
    """An M2 x 5 pan head on a board whose top is at z. Head up to 3.5 across."""
    return cyl(x, y, z + 0.01, z + 1.5, 1.75) + cyl(x, y, z - 3.4, z + 0.02, 0.98)


UNDER = {n for n, row in PERF.items() if row[0] == 'bottom'}


def perfboard():
    """The main board: a drilled perfboard and each part on it."""
    b = box(BX0, BX0 + BW, BY0, BY0 + BH, BZ, BTOP)
    grid = [(*hole(f'{c}{k}'), 0.5) for c in COLS for k in range(1, 15)]
    out = {'perfboard': b - Manifold.batch_boolean([cyl(x, y, 0, 40, r) for x, y, r in [*grid, *((x, y, 1.1) for x, y in HOLES)]], OpType.Add)}
    for name, (side, x0, x1, y0, y1, h, lift, pins) in PERF.items():
        s = box(x0, x1, y0, y1, BTOP + lift, BTOP + h) if side == 'top' else box(x0, x1, y0, y1, BZ - h, BZ - lift)
        for x, y in map(hole, pins.split()):                                 # legs, and pin tails trimmed short
            s += cyl(x, y, BTOP - 0.01, BTOP + lift + 0.01, 0.6) if side == 'top' else cyl(x, y, BZ - h - 0.6, BZ + 0.01, 0.6)
        out[name] = s
    out['USB-C 6050'] += box(-4.5, 4.5, 45.0, 53.0, BTOP, BTOP + 3.3)        # the sunken connector's shell
    out['switch 2810'] += box(16.9, 18.7, 44.8, 45.8, 5.0, 6.6)              # its slider
    return out


def parts():
    p = {}
    z = BASE_T + POST_S
    x0, y0 = SENSOR_L
    p['STCC4 + SHT41'] = (qt_board(SENSOR_L, z) + box(x0 + 4.076, x0 + 5.576, y0 + 11.95, y0 + 13.45, z + BOARD, z + BOARD + 0.6)
                          + box(x0 + 8.914, x0 + 11.914, y0 + 10.7, y0 + 14.7, z + BOARD, z + BOARD + 1.2))
    x0, y0 = SENSOR_R
    p['SGP41'] = qt_board(SENSOR_R, z) + box(x0 + 7.64, x0 + 10.14, y0 + 11.45, y0 + 13.95, z + BOARD, z + BOARD + 0.9)
    x0, y0 = VEML_XY
    p['VEML7700'] = qt_board(VEML_XY, BZ) + box(x0 + 2.86, x0 + 5.26, y0 + 9.3, y0 + 16.1, BTOP, BTOP + 3.0)
    p['cable STCC4'] = qt_plug(SENSOR_L, z)
    p['cable SGP41'] = qt_plug(SENSOR_R, z)
    p['cable VEML7700'] = qt_plug(VEML_XY, BZ) + qt_plug(VEML_XY, BZ, False)

    board = perfboard()
    p['back of perfboard'] = Manifold.batch_boolean([s for n, s in board.items() if n in UNDER], OpType.Add)
    p['light plug'] = box(-45.0, -25.5, 78.6, 86.6, BASE_T + 0.1, BASE_T + 6.4)   # inline pair, resting on the base
    p['main board'] = Manifold.batch_boolean([s for n, s in board.items() if n not in UNDER], OpType.Add)

    p['USB-C plug'] = box(-6.175, 6.175, 10.2, 45.2, JACK_Z - 3.25, JACK_Z + 3.25)
    p['USB-C cable'] = cyl_y(0, -30, 10.2, JACK_Z, 2.5)
    for x, n in ((-FX, 'left Jewel'), (FX, 'right Jewel')):
        z = BASE_T + POST_J
        j = cyl(x, FY, z, z + BOARD, 11.5)
        for lx, ly, turn in JEWEL_LEDS:
            j += box(-2.7, 2.7, -2.5, 2.5, z + BOARD, z + BOARD + 1.6).rotate((0, 0, turn)).translate((x + lx, FY + ly, 0))
        j += box(x - 4.4, x + 4.4, FY - 5.2, FY + 5.2, BASE_T + 0.9, z)      # solder tails and wires
        for dx in (-9.5, 9.5):
            j -= cyl(x + dx, FY, 0, 40, 1.1)
        p[n] = j
    p['antenna'] = box(*ANT, 13.6, 13.9)
    p['top wall screw'] = cyl(*TOP_SCREW, BASE_T + 0.05, BASE_T + 3.3, 4.15)
    p['lower wall screw'] = cyl(*LOW_SCREW, BASE_T + 0.05, BASE_T + 3.3, 4.15)
    p['lock screw'] = cyl_y(LOCK_X, LOCK_SEAT - 1.5, LOCK_SEAT - 0.01, LOCK_Z, 1.75) + cyl_y(LOCK_X, LOCK_SEAT - 0.02, LOCK_SEAT + 5, LOCK_Z, 0.88)
    p['bench USB plug'] = box(31.5, 60.0, 68.7, 81.1, BTOP + 1.7, BTOP + 7.7)
    return p


def screws():
    """The 14 board screws."""
    import enclosure as e
    out = [m2_screw(x, y, BTOP) for x, y in HOLES + e.veml_holes()]
    out += [m2_screw(x, y, BASE_T + POST_S + BOARD) for c in (SENSOR_L, SENSOR_R) for x, y in e.sensor_holes(c)]
    return out + [m2_screw(x, y, BASE_T + POST_J + BOARD) for x, y in e.jewel_holes()]
