"""Stand-ins for the real parts, in the housing's axes: boards, sensors, lights, plug, cables and screws.

Sizes come from data sheets and board files, not from parts in hand. check.py and preview.py use them.
The two main boards share an outline, holes and jack position: kind is 'perf' or 'pcb'."""
from enclosure import (ANT, BASE_T, BH, BTOP, BW, BX0, BY0, BZ, FX, FY, HOLES, JACK_Z, LOCK_SEAT, LOCK_X, LOCK_Z, LOW_SCREW, PCB,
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
    b = box(x0, x0 + 17.78, y0, y0 + 25.4, z, z + PCB)
    for y in (y0, y0 + 25.4 - 4.25):
        b += box(x0 + 5.89, x0 + 11.89, y, y + 4.25, z + PCB, z + PCB + 3.0)
    for x, y in upright(corner, [(2.54, 2.54), (22.86, 2.54), (2.54, 15.24), (22.86, 15.24)]):
        b -= cyl(x, y, 0, 40, 1.25)
    return b


def qt_plug(corner, z, up=True):
    y0, y1 = (corner[1] + 23.4, corner[1] + 30.4) if up else (corner[1] - 5.0, corner[1] + 2.0)
    return box(corner[0] + 5.89, corner[0] + 11.89, y0, y1, z + PCB, z + PCB + 3.0)


def m2_screw(x, y, z):
    """An M2 x 5 pan head on a board whose top is at z. Head up to 3.5 across."""
    return cyl(x, y, z + 0.01, z + 1.5, 1.75) + cyl(x, y, z - 3.4, z + 0.02, 0.98)


def parts(kind='perf'):
    p = {}
    z = BASE_T + POST_S
    x0, y0 = SENSOR_L
    p['STCC4 + SHT41'] = (qt_board(SENSOR_L, z) + box(x0 + 4.076, x0 + 5.576, y0 + 11.95, y0 + 13.45, z + PCB, z + PCB + 0.6)
                          + box(x0 + 8.914, x0 + 11.914, y0 + 10.7, y0 + 14.7, z + PCB, z + PCB + 1.2))
    x0, y0 = SENSOR_R
    p['SGP41'] = qt_board(SENSOR_R, z) + box(x0 + 7.64, x0 + 10.14, y0 + 11.45, y0 + 13.95, z + PCB, z + PCB + 0.9)
    x0, y0 = VEML_XY
    p['VEML7700'] = qt_board(VEML_XY, BZ) + box(x0 + 2.86, x0 + 5.26, y0 + 9.3, y0 + 16.1, BTOP, BTOP + 3.0)
    p['cable STCC4'] = qt_plug(SENSOR_L, z)
    p['cable SGP41'] = qt_plug(SENSOR_R, z)
    p['cable VEML7700'] = qt_plug(VEML_XY, BZ) + qt_plug(VEML_XY, BZ, False)

    b = box(BX0, BX0 + BW, BY0, BY0 + BH, BZ, BTOP)
    for x, y in HOLES:
        b -= cyl(x, y, 0, 40, 1.1)
    if kind == 'pcb':
        b += box(14.08, 35.08, 63.0, 80.8, BTOP, BTOP + 1.2)                 # XIAO, soldered flat
        b += box(28.0, 35.6, 67.2, 76.6, BTOP + 1.2, BTOP + 4.4)             # its USB-C
        b += box(18.4, 27.0, 66.0, 78.0, BTOP + 1.2, BTOP + 3.4)             # its shield
        b += box(-4.7, 4.7, 45.55, 52.45, BTOP, BTOP + 3.3)                  # USB4125
        b += box(12.1, 20.9, 47.0, 51.6, BTOP, BTOP + 4.7)                   # slide switch
        b += box(14.5, 18.5, 43.05, 47.1, BTOP + 1.2, BTOP + 3.4)            # its lever, both positions
        b += box(-14.25, -10.6, 45.5, 49.25, BTOP, BTOP + 1.4)               # button
        b += box(7.35, 10.4, 46.3, 47.8, BTOP, BTOP + 1.0)                   # status LED
        for y in (71.1, 79.0):
            b += box(BX0 + 5.55, BX0 + 9.95, y - 3.05, y + 3.05, BTOP, BTOP + 3.0)
        b += box(BX0 + 55.15, BX0 + 59.55, 51.95, 58.05, BTOP, BTOP + 3.0)
        b += box(-4.05, 4.05, 77.9, 85.7, BTOP, BTOP + 4.85)                 # light socket
        b += box(-19.4, -1.65, 53.9, 66.5, BTOP, BTOP + 4.0)                 # CR1220 holder and cell
        q = box(BX0 + 57.0, 40.1, 52.5, 57.5, BTOP + 0.05, BTOP + 3.0)
        for y in (71.1, 79.0):
            q += box(BX0 + 0.4, BX0 + 8.0, y - 2.5, y + 2.5, BTOP + 0.05, BTOP + 3.0)
        p['sensor plugs at board'] = q
        p['light plug'] = box(-4.0, 4.0, 86.2, 94.2, BTOP + 0.4, BTOP + 4.8)
    else:
        back = Manifold()
        for side, px0, px1, py0, py1, h, lift, pins in PERF.values():
            if side == 'top':
                b += box(px0, px1, py0, py1, BTOP + lift, BTOP + h)
            else:
                back += box(px0, px1, py0, py1, BZ - h, BZ - lift)
            for k in pins.split():
                hx, hy = hole(k)
                if side == 'top':
                    b += cyl(hx, hy, BTOP - 0.01, BTOP + lift + 0.01, 0.6)
                else:
                    back += cyl(hx, hy, BZ - h - 0.6, BZ + 0.01, 0.6)          # pin tails, trimmed
        b += box(-4.5, 4.5, 45.0, 53.0, BTOP, BTOP + 3.3)                    # the sunken connector's shell
        back += box(16.9, 18.7, 44.8, 45.8, 5.0, 6.6)                        # the 2810's slider
        p['back of perfboard'] = back
        p['light plug'] = box(-45.0, -25.5, 78.6, 86.6, BASE_T + 0.1, BASE_T + 6.4)   # inline pair, resting on the base
    p['main board'] = b

    p['USB-C plug'] = box(-6.175, 6.175, 10.2, 45.2, JACK_Z - 3.25, JACK_Z + 3.25)
    p['USB-C cable'] = cyl_y(0, -30, 10.2, JACK_Z, 2.5)
    for x, n in ((-FX, 'left Jewel'), (FX, 'right Jewel')):
        z = BASE_T + POST_J
        j = cyl(x, FY, z, z + PCB, 11.5)
        for lx, ly, turn in JEWEL_LEDS:
            j += box(-2.7, 2.7, -2.5, 2.5, z + PCB, z + PCB + 1.6).rotate((0, 0, turn)).translate((x + lx, FY + ly, 0))
        j += box(x - 4.4, x + 4.4, FY - 5.2, FY + 5.2, BASE_T + 0.9, z)      # solder tails and wires
        for dx in (-9.5, 9.5):
            j -= cyl(x + dx, FY, 0, 40, 1.1)
        p[n] = j
    p['antenna'] = box(*ANT, 13.6, 13.9)
    p['top wall screw'] = cyl(*TOP_SCREW, BASE_T + 0.05, BASE_T + 3.3, 4.15)
    p['lower wall screw'] = cyl(*LOW_SCREW, BASE_T + 0.05, BASE_T + 3.3, 4.15)
    p['lock screw'] = cyl_y(LOCK_X, LOCK_SEAT - 1.5, LOCK_SEAT - 0.01, LOCK_Z, 1.75) + cyl_y(LOCK_X, LOCK_SEAT - 0.02, LOCK_SEAT + 5, LOCK_Z, 0.88)
    p['bench USB plug'] = box(36.0, 60.0, 65.7, 78.1, BTOP + 0.05, BTOP + 6.05) if kind == 'pcb' else box(31.5, 60.0, 68.7, 81.1, BTOP + 1.7, BTOP + 7.7)
    return p


def screws():
    """The 14 board screws."""
    import enclosure as e
    out = [m2_screw(x, y, BTOP) for x, y in HOLES + e.veml_holes()]
    out += [m2_screw(x, y, BASE_T + POST_S + PCB) for c in (SENSOR_L, SENSOR_R) for x, y in e.sensor_holes(c)]
    return out + [m2_screw(x, y, BASE_T + POST_J + PCB) for x, y in e.jewel_holes()]
