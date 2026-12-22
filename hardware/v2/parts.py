"""Stand-ins for the real parts, in the housing's axes: the perfboard, sensors, lights, plug, wires and screws.

Sizes come from data sheets, board files and shop photos, not from parts in hand. check.py and preview.py use them.
tools/v2_wiring.py says where each part sits on the perfboard. This file adds how tall it is."""
from pathlib import Path
import sys

from manifold3d import OpType

from enclosure import (ANT, BASE_T, BH, BOARD, BOOT, BTOP, BW, BX0, BY0, BZ, CLOCK_XY, CO2_XY, FX, FY, HOLES, JACK_Z, KEY_HOLES, KEY_T, KEY_Z,
                       LOCK_SEAT, LOCK_X, LOCK_Z, LOW_SCREW, POST, POST_J, POST_S, SGP_XY, TOP_SCREW, VEML_XY, XIAO, Manifold, box,
                       clock_holes, co2_holes, cyl, cyl_y, jewel_holes, sgp_hole, upright, veml_holes, washer)

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'tools'))
import v2_wiring as wiring                                                   # noqa: E402

# Part: (underside, top) above the perfboard
HEIGHT = {'Fuse': (0.5, 3.6), '100k': (0, 2.5), '47k': (0, 2.5), '100 nF, small': (0, 5.0), '10k': (0, 2.5), '330': (0, 2.5),
          '100 uF': (0, 6.6), '74AHCT14': (0.4, 4.6), '100 nF': (0, 5.0)}
BUTTON = (0.6, 2.0)                # the XIAO's buttons are somewhere between these heights
CLOCK_T = 1.0                      # the clock's board is thinner than the others
WASHER_T = 1.0
JEWEL_LEDS = [(0, 0, 0), (0, 8, 0), (6.9, 4, 300), (6.9, -4, 240), (0, -8.2, 180), (-6.9, -4, 120), (-6.9, 4, 60)]   # x, y, turn


def hole(name):
    c, r = wiring.grid(name)
    return BX0 + wiring.A1_X + wiring.PITCH * c, BY0 + wiring.A1_Y + wiring.PITCH * (r - 1)


def add(solids):
    return Manifold.batch_boolean(list(solids), OpType.Add)


def m2_screw(x, y, z):
    """An M2 x 6 self-tapping screw whose head sits at z. Head up to 4 across. The thread is drawn thin enough for its pilot hole."""
    return cyl(x, y, z + 0.01, z + 1.6, 2.0) + cyl(x, y, z - 5.9, z + 0.02, 0.83)


def xiao():
    """The XIAO ESP32-C5, jack down, on its header. Its pins poke through the top."""
    x0, x1, y0, y1 = wiring.PARTS['XIAO'][0]
    s = box(x0, x1, y0, y1, XIAO - 1.2, XIAO)
    s += box(-4.5, 4.5, 45.03, 52.4, XIAO, XIAO + 3.2)                       # jack
    s += box(-6.2, 6.2, 53.0, 63.6, XIAO - 0.01, XIAO + 2.6)                 # radio's shield
    s += cyl(0, 66.0, XIAO - 0.01, XIAO + 2.4, 1.7)                          # antenna plug
    for sx in (-1, 1):
        s += box(sx * BOOT[0] - 1.5, sx * BOOT[0] + 1.5, BOOT[1] - 1.3, BOOT[1] + 1.3, XIAO - 0.01, XIAO + BUTTON[1])
    for pin in wiring.PARTS['XIAO'][2]:
        x, y = hole(pin)
        s += box(x - 1.27, x + 1.27, y - 1.27, y + 1.27, BTOP, XIAO - 1.19) + cyl(x, y, XIAO - 0.01, XIAO + 1.8, 0.45)
    return s


def perfboard():
    """The main board: a drilled perfboard and each part on it."""
    b = box(BX0, BX0 + BW, BY0, BY0 + BH, BZ, BTOP)
    grid = [(*hole(f'{c}{r}'), 0.5) for c in wiring.COLS for r in range(1, wiring.ROWS + 1)]
    out = {'perfboard': b - add(cyl(x, y, 0, 40, r) for x, y, r in [*grid, *((x, y, 1.1) for x, y in HOLES)]), 'XIAO': xiao()}
    for name, (low, high) in HEIGHT.items():
        (x0, x1, y0, y1), _, pins = wiring.PARTS[name]
        s = box(x0, x1, y0, y1, BTOP + low, BTOP + high)
        for x, y in map(hole, pins):                                         # legs
            near = min(max(x, x0 + 0.4), x1 - 0.4), min(max(y, y0 + 0.4), y1 - 0.4)
            s += box(min(x, near[0]) - 0.3, max(x, near[0]) + 0.3, min(y, near[1]) - 0.3, max(y, near[1]) + 0.3, BTOP - 0.01, BTOP + low + 0.6)
        out[name] = s
    return out


def behind():
    """The space the joints and wires on the back of the perfboard may use."""
    (x0, y0), (x1, y1) = hole('A1'), hole(f'T{wiring.ROWS}')
    return box(x0 - 0.9, x1 + 0.9, y0 - 1.0, y1 + 1.0, BZ - 2.6, BZ)


def light_sensor():
    """Adafruit 5378 with a QT cable in its upper socket."""
    x0, y0, z = *VEML_XY, BASE_T + POST
    b = box(x0, x0 + 17.78, y0, y0 + 25.4, z, z + BOARD)
    for y in (y0, y0 + 25.4 - 4.25):
        b += box(x0 + 5.89, x0 + 11.89, y, y + 4.25, z + BOARD, z + BOARD + 3.0)
    for x, y in upright(VEML_XY, [(2.54, 2.54), (22.86, 2.54), (2.54, 15.24), (22.86, 15.24)]):
        b -= cyl(x, y, 0, 40, 1.25)
    b += box(x0 + 2.86, x0 + 5.26, y0 + 9.3, y0 + 16.1, z + BOARD, z + BOARD + 3.0)
    return b + box(x0 + 5.89, x0 + 11.89, y0 + 23.4, y0 + 29.0, z + BOARD, z + BOARD + 3.0)


def co2_sensor():
    """DFRobot SEN0678, holes down, with its plug in."""
    x0, y0, z = *CO2_XY, BASE_T + POST_S
    top = z + BOARD
    b = box(x0, x0 + 22, y0, y0 + 32, z, top)
    for x, y in co2_holes():
        b -= cyl(x, y, 0, 40, 1.7)
    b += box(x0 + 9.5, x0 + 12.5, y0 + 1.5, y0 + 5.5, top, top + 1.0)        # SHT40, between the holes
    b += box(x0 + 6.0, x0 + 16.0, y0 + 10.0, y0 + 20.0, top, top + 3.0)      # STCC4 and its parts
    return b + box(x0 + 6.0, x0 + 16.0, y0 + 24.4, y0 + 34.3, top, top + 5.5)


def air_sensor():
    """A GY-SGP41, header holes up, with wires soldered to it."""
    x0, y0, z = *SGP_XY, BASE_T + POST_S
    x, y = sgp_hole()
    b = box(x0, x0 + 11, y0, y0 + 13.7, z, z + BOARD) - cyl(x, y, 0, 40, 1.95)
    b += box(x0 + 2.0, x0 + 4.6, y0 + 1.6, y0 + 4.2, z + BOARD, z + BOARD + 0.9)
    return b + box(x0 + 0.7, x0 + 10.3, y0 + 11.0, y0 + 13.4, z - 1.5, z + BOARD + 1.5)


def clock():
    """DFRobot DFR0641: chips to the room, holes down, wires soldered at the top. The coin cell is trapped behind it."""
    x0, y0, z = *CLOCK_XY, BASE_T + POST
    b = box(x0, x0 + 21, y0, y0 + 22.5, z, z + CLOCK_T)
    for x, y in clock_holes():
        b -= cyl(x, y, 0, 40, 1.05)
    b += box(x0 + 2.4, x0 + 18.2, y0 + 4.1, y0 + 19.4, z - 4.0, z)           # holder and CR1220
    b += box(x0 + 0.2, x0 + 20.8, y0 + 9.5, y0 + 14.0, z - 0.7, z)           # the holder's contact tabs
    b += box(x0 + 4.0, x0 + 17.0, y0 + 6.0, y0 + 18.0, z + CLOCK_T, z + CLOCK_T + 2.8)
    return b + box(x0 + 1.4, x0 + 19.6, y0 + 20.2, y0 + 22.4, z - 1.5, z + CLOCK_T + 1.5)


def parts():
    p = {'main board': add(perfboard().values()), 'wires behind the board': behind(), 'VEML7700': light_sensor(), 'STCC4 + SHT40': co2_sensor(),
         'SGP41': air_sensor(), 'clock': clock()}
    p['USB-C plug'] = box(-6.175, 6.175, 10.2, 45.0, JACK_Z - 3.25, JACK_Z + 3.25)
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
    p['lock screw'] = cyl_y(LOCK_X, LOCK_SEAT - 1.6, LOCK_SEAT - 0.01, LOCK_Z, 2.0) + cyl_y(LOCK_X, LOCK_SEAT - 0.02, LOCK_SEAT + 6, LOCK_Z, 0.83)
    z = BASE_T + POST_S + BOARD
    p['washers'] = add(washer().translate((x, y, z + 0.01)) for x, y in [*co2_holes(), sgp_hole()])
    return p


def screws():
    """The 17 M2 x 6 screws that go in from the front: (x, y, height of the seat)."""
    out = [(x, y, BTOP) for x, y in HOLES] + [(x, y, BASE_T + POST + BOARD) for x, y in veml_holes()]
    out += [(x, y, BASE_T + POST + CLOCK_T) for x, y in clock_holes()]
    out += [(x, y, BASE_T + POST_S + BOARD + WASHER_T + 0.02) for x, y in [*co2_holes(), sgp_hole()]]
    out += [(x, y, BASE_T + POST_J + BOARD) for x, y in jewel_holes()]
    return out + [(x, y, KEY_Z + KEY_T) for x, y in KEY_HOLES]


def lanes():
    """The room each loose wire needs on its way, as boxes that touch: name, then x, y and z ranges."""
    return {
        'CO2 wires': [(-35.6, -31.6, 37.4, 46.6, 6.9, 9.9), (-35.6, -24.0, 46.6, 51.6, 6.9, 9.9), (-27.4, -24.0, 51.0, 85.8, 7.8, 11.0),
                      (-27.4, 22.0, 80.6, 85.8, 7.9, 11.9), (21.0, 31.6, 66.0, 85.8, 7.0, 11.9)],
        'light sensor wires': [(-39.0, -34.2, 81.1, 85.8, 7.9, 11.9), (-39.0, -27.4, 81.1, 85.8, 7.9, 11.9)],
        'air quality wires': [(36.2, 39.4, 21.8, 50.6, 7.3, 9.9), (28.6, 39.4, 50.6, 61.0, 7.8, 10.4)],
        'clock wires': [(13.7, 17.3, 26.6, 47.6, 8.9, 11.9), (13.7, 23.6, 45.9, 47.8, 7.2, 11.9), (20.2, 23.6, 45.9, 56.0, 7.2, 11.5)],
        'light wires': [(-19.0, -16.5, 76.6, 86.1, 6.2, 7.8), (-19.7, -16.5, 86.05, 87.1, 2.6, 7.8), (-25.4, -19.7, 86.2, 92.0, 2.6, 5.0)],
        'wires between the flowers': [(-10.7, -5.8, 106.5, 109.3, 3.8, 5.1), (-5.8, -4.3, 106.5, 111.5, 3.8, 5.1), (-4.3, 4.3, 109.8, 111.5, 3.8, 5.1),
                                      (4.3, 5.8, 106.5, 111.5, 3.8, 5.1), (5.8, 10.7, 106.5, 109.3, 3.8, 5.1)],
        'antenna lead': [(0.0, 1.8, 67.8, 88.0, 11.95, 13.6), (0.0, 5.7, 86.2, 91.0, 2.6, 13.6), (4.3, 5.7, 86.2, 123.0, 2.6, 3.8), (4.3, 5.7, 121.4, 123.0, 2.6, 13.6)],
    }
