"""What the guide says, read from its sources: the parts, prices and links in docs/v2/wiring.md, the pins, holes and wires in
tools/v2_wiring.py, and the housing in hardware/v2. The text here only gives each part a number and a short name."""
from collections import namedtuple
import re

from models import ROOT, e, real, wiring

SOURCE = (ROOT / 'docs' / 'v2' / 'wiring.md').read_text(encoding='utf-8')
HOUSING = (ROOT / 'hardware' / 'v2' / 'README.md').read_text(encoding='utf-8')
USED, FAULTS = wiring.check()
ROUTES = wiring.routes(USED)
HOLES = '[A-T](?:1[0-4]|[1-9])'


def plain(cell):
    """Markdown to plain words."""
    return re.sub(r'\[([^]]*)\]\([^)]*\)', r'\1', cell).replace('**', '').replace('`', '').strip()


def links(cell):
    return re.findall(r'\[([^]]*)\]\((http[^)]*)\)', cell)


def table(text, heading):
    """The rows of the first table under a heading, with their markdown."""
    after = text.split(f'\n{heading}\n', 1)
    if len(after) != 2:
        raise SystemExit(f'There is no heading "{heading}" in the source.')
    rows = []
    for line in after[1].split('\n'):
        if line.startswith('|'):
            rows.append([c.strip() for c in line.strip().strip('|').split('|')])
        elif rows or line.startswith('#'):
            break
    return rows[2:]


BUILDS = {plain(r[0]).split(':')[0]: [plain(c) for c in r[1:]] for r in table(SOURCE, '## Parts')}
STAGES = [(plain(r[0]), plain(r[1]), plain(r[2])) for r in table(SOURCE, '### Start small')]
BASE = table(SOURCE, '### Base build')
ADDONS = table(SOURCE, '### Add-ons')
COSTS = table(SOURCE, '### What each function costs')
INSTEAD = table(SOURCE, "### If you can't get a part")
PINS = table(SOURCE, '### Pin map')
CHECKS = table(SOURCE, '### The checks')

Part = namedtuple('Part', 'no name qty find note price buy', defaults=('', '', ()))
XIAO, BOARD, CO2, JEWEL, LIGHT, QT, CHIP, FUSE, R330, R10K, R47K, R100K, C100N, C100U = range(21, 35)
ORANGE, BLACK, WHITE, BLUE, CHARGER = range(35, 40)
M2, WALL_SCREW, TIE, FOAM, COVER, FILAMENT = range(41, 47)
P_BASE, P_KEY, P_WASHER, P_ARCH, P_PLANTER, P_LINER, P_MASK = range(51, 58)
AIR, CLOCK, CELL, NFC = range(61, 65)

SCREWS = {'Perfboard': len(e.HOLES), 'Light sensor': len(e.veml_holes()), 'CO₂ sensor': len(e.co2_holes()), 'Jewels': len(e.jewel_holes()),
          'Boot key': len(e.KEY_HOLES), 'Planter, from below': 1, 'Air quality sensor': 1, 'Clock': len(e.clock_holes())}
ALL_SCREWS = len(real.screws()) + 1                # and the one that locks the planter
BASE_SCREWS = ALL_SCREWS - SCREWS['Air quality sensor'] - SCREWS['Clock']
COUNT = {name: sum(1 for one in wiring.PARTS if wiring.VALUES.get(one, one) == name) for name in ('100 nF', '100 µF', '330 Ω', '10 kΩ', '47 kΩ', '100 kΩ', '74AHCT14', 'Fuse')}

# number, name, how many Clover needs, how its row in wiring.md begins, and a line of help
LIST = [
    Part(XIAO, 'XIAO ESP32-C5', 1, 'Seeed XIAO', 'With its antenna and two 7-pin strips. The controller.'),
    Part(BOARD, 'Perfboard', 1, 'Perfboard', '60 × 40 mm, 20 × 14 holes'),
    Part(CO2, 'CO₂ sensor SEN0678', 1, 'DFRobot SEN0678', 'With its cable. Also measures temperature and humidity.'),
    Part(JEWEL, 'NeoPixel Jewel, RGBW', 2, 'NeoPixel Jewel', 'Round board with 7 lights'),
    Part(LIGHT, 'Light sensor VEML7700', 1, 'VEML7700', 'The right-angle one'),
    Part(QT, 'STEMMA QT cable', 1, 'STEMMA QT cable', '300 mm. You cut it.'),
    Part(CHIP, '74AHCT14 chip', COUNT['74AHCT14'], '74AHCT14', '14 legs. It must say AHCT.'),
    Part(FUSE, 'Resettable fuse XF025', COUNT['Fuse'], 'Resettable fuse', 'Yellow, two legs, 0.25 A'),
    Part(R330, 'Resistor 330 Ω', COUNT['330 Ω'], 'Resistor packs', '470 Ω does the same job'),
    Part(R10K, 'Resistor 10 kΩ', COUNT['10 kΩ'], 'Resistor packs'),
    Part(R47K, 'Resistor 47 kΩ', COUNT['47 kΩ'], 'Resistor packs'),
    Part(R100K, 'Resistor 100 kΩ', COUNT['100 kΩ'], 'Resistor packs'),
    Part(C100N, 'Capacitor 100 nF', COUNT['100 nF'], 'Capacitor packs', 'Small disc, may say 104'),
    Part(C100U, 'Capacitor 100 µF', COUNT['100 µF'], 'Capacitor packs', '16 V. A can with a stripe.'),
    Part(ORANGE, 'Orange wire', 1, '26 AWG', '26 AWG silicone, 2 m. Only for 5 V.'),
    Part(BLACK, 'Black wire', 1, '26 AWG', '2 m. Ground.'),
    Part(WHITE, 'White wire', 1, '26 AWG', '2 m. 3.3 V.'),
    Part(BLUE, 'Blue wire', 1, '26 AWG', '2 m. Signals.'),
    Part(CHARGER, 'USB-C charger and cable', 1, 'USB-C charger', 'Any good USB-C phone charger will do'),
    Part(M2, 'Screw M2 × 6 mm', BASE_SCREWS, 'M2 × 6', 'Self-tapping. Head no wider than 4 mm.'),
    Part(WALL_SCREW, 'Wall screw #8', 2, 'Two #8', 'Pan head, about 32 mm (1¼ in) long, with anchors'),
    Part(TIE, 'Cable tie', 1, 'Two #8', 'Up to 2.5 mm wide. Take a few: you cut it to swap the cable.'),
    Part(FOAM, 'Black foam', 1, 'Two #8', '7 mm thick, hand-sized, with a sticky side. Not tape.'),
    Part(COVER, 'Cord cover', 1, 'Cord cover', 'For the cable on the wall'),
    Part(FILAMENT, 'PETG filament, white', 1, '**White** PETG', 'About 100 g'),
    Part(AIR, 'Air quality sensor GY-SGP41', 1, 'Air quality', 'About 10 × 13 mm'),
    Part(CLOCK, 'Clock DFR0641', 1, 'Clock', 'Keeps the time in a power cut'),
    Part(CELL, 'Coin cell CR1220', 1, 'CR1220', 'For the clock'),
    Part(NFC, 'NFC sticker', 1, 'NFC sticker', 'Opens the app on a tap'),
]
PRINTED = {P_BASE: ('Base', 1), P_KEY: ('Boot key', 1), P_WASHER: ('Washer', len(e.co2_holes()) + 1), P_ARCH: ('Arch', 1), P_PLANTER: ('Planter', 1),
           P_LINER: ('Liner ring', 2), P_MASK: ('Petal mask', 2)}


def row_of(part):
    found = [r for r in BASE + ADDONS if r[0].startswith(part.find)]
    if len(found) != 1:
        raise SystemExit(f'wiring.md has {len(found)} rows for part {part.no}, "{part.find}".')
    return found[0]


PARTS = {p.no: p._replace(price=row_of(p)[-2], buy=tuple(links(row_of(p)[-1]))) for p in LIST}


def name(no):
    return PARTS[no].name if no in PARTS else PRINTED[no][0]


def where(part, label):
    """The hole of one pin, by what is written beside it."""
    pins = wiring.PARTS[part][2] if part in wiring.PARTS else wiring.LEADS[part]
    found = [h for h, (say, _) in pins.items() if say == label]
    assert len(found) == 1, (part, label)
    return found[0]


def pair(part):
    """The two holes of a part with two legs, from left to right, and from the bottom up."""
    return sorted(wiring.PARTS[part][2], key=wiring.grid)


def says(hole):
    """What a hole belongs to, in words."""
    part, label, net = USED[hole]
    part = {'XIAO': 'XIAO', 'Lights': 'lights'}.get(part, wiring.VALUES.get(part, part))
    if part == 'XIAO':
        return f'XIAO {label}'
    if part == '74AHCT14':
        return f'chip leg {label}'
    if part == 'Fuse':
        return 'fuse'
    if part in wiring.WORDS:
        return f'sensors {label}'
    if part == '100 µF':
        return '100 µF ' + ('plus' if '+' in label else 'stripe')
    return f'{part} {label}' if part == 'lights' else part


def wires():
    """(number, from, to, colour, mm, what it carries)"""
    return [(n, a, b, wiring.NETS[USED[a][2]][1], wiring.length(path), wiring.NETS[USED[a][2]][0]) for n, ((a, b, _), path) in enumerate(zip(wiring.WIRES, ROUTES), 1)]


def money(text):
    return [float(x) for x in re.findall(r'\d+\.\d\d', text)]


def lines():
    """Every fact the guide relies on, one on each line. It's kept beside the PDF, and compared with the sources."""
    out = ['Parts']
    out += [f'{p.no} | {p.name} | {p.qty} | {p.price} | ' + ', '.join(url for _, url in p.buy) for p in PARTS.values()]
    out += [f'{no} | {n} | {q} | printed' for no, (n, q) in PRINTED.items()]
    out += ['Screws', *(f'{k} | {v}' for k, v in SCREWS.items()), f'All | {ALL_SCREWS} | without the extras {BASE_SCREWS}']
    out += ['Prices', *(f'{k} | ' + ' | '.join(v) for k, v in BUILDS.items()), *(' | '.join(r) for r in STAGES)]
    out += ['Holes', *(f'{h} | {p} | {label} | {net or "no wire"}' for h, (p, label, net) in sorted(USED.items(), key=lambda one: wiring.grid(one[0])))]
    out += ['Links', *(f'{wiring.letter(n)} | {run} | step {s}' for n, (run, s) in enumerate(wiring.LINKS))]
    out += ['Wires', *(' | '.join(map(str, w)) for w in wires())]
    out += ['Must not beep', *(f'{run} | {harm}' for run, harm in wiring.BRIDGES)]
    out += ['Pin map', *(' | '.join(plain(c) for c in r) for r in PINS)]
    out += ['Tables', *(' | '.join(plain(c) for c in r) for h in ("| Sensor | Prepare", "| From | To | Wire", "| Red probe on", "| Between", "| Address") for r in rows_after(h))]
    out += ['Checks', *(' | '.join(plain(c) for c in r) for r in CHECKS)]
    out += ['Housing', *(f'{k} | {v}' for k, v in {
        'size': (e.W, e.H, e.D), 'wall screws apart': e.TOP_SCREW[1] - e.LOW_SCREW[1], 'fit test': (e.M2_HOLE, e.WINDOW, e.FIT)}.items())]
    return out


def rows_after(start):
    """The rows of the table in wiring.md whose heading line begins like this."""
    return rows_in(SOURCE, start)


def rows_in(source, start):
    all_lines = source.split('\n')
    at = [i for i, line in enumerate(all_lines) if line.startswith(start)]
    if len(at) != 1:
        raise SystemExit(f'The source has {len(at)} tables that begin with "{start}".')
    rows = []
    for line in all_lines[at[0] + 2:]:
        if not line.strip().startswith('|'):
            break
        rows.append([c.strip() for c in line.strip().strip('|').split('|')])
    return rows


def faults():
    """Where the sources disagree with each other."""
    out = list(FAULTS)
    if ALL_SCREWS != sum(SCREWS.values()):
        out.append(f'The screws add up to {sum(SCREWS.values())}, and the model has {ALL_SCREWS}.')
    for text, where_ in ((SOURCE, 'wiring.md'), (HOUSING, 'hardware/v2/README.md')):
        said = re.search(r'Clover uses (\d+)\.|- (\d+) M2 × 6 mm', text)
        if not said or int(said[1] or said[2]) != ALL_SCREWS:
            out.append(f'{where_} has another number of M2 screws than the model, {ALL_SCREWS}.')
    base = round(sum(money(r[2])[0] for r in BASE), 2)
    if [f'${base}'] != BUILDS['Base'][:1]:
        out.append(f'The base parts add up to {base}, and wiring.md says {BUILDS["Base"][0]}.')
    full = round(base + sum(money(r[1])[0] for r in ADDONS[:3]) - 5, 2)          # the CO2 board costs 5 less at DFRobot
    if f'${full}' != BUILDS['Full'][0]:
        out.append(f'The full build adds up to {full}, and wiring.md says {BUILDS["Full"][0]}.')
    ship, own = 7, sum(money(row_of(PARTS[n])[2])[0] for n in (CHARGER, ORANGE, FILAMENT))
    for name, sum_, parcels in (('Base', base, 1), ('Full', full, 2)):
        want = [f'${sum_:.2f}', f'${sum_ + ship * parcels:.2f}', f'${sum_ + ship * parcels - own:.2f}']
        if BUILDS[name] != want:
            out.append(f'{name}: the parts, with shipping, and without what you own are {want}, and wiring.md says {BUILDS[name]}.')
    total = 0
    for what, adds, so_far in STAGES:
        total = round(total + float(adds), 2)
        if float(so_far) != total:
            out.append(f'Start small, "{what}": {total} so far, and wiring.md says {so_far}.')
    if total != base:
        out.append('Start small ends at another sum than the base build.')
    if f'{e.TOP_SCREW[1] - e.LOW_SCREW[1]:g} mm apart' not in HOUSING:
        out.append('hardware/v2/README.md has another distance between the wall screws than the model.')
    # The pin map, against the board, and against what the firmware uses
    board = {}
    for pins, chip_, hole_, _ in PINS:
        for pin, gpio, h in zip(plain(pins).split(', '), re.findall(r'\d+', chip_), re.findall(HOLES, hole_)):
            board[pin] = int(gpio)
            if USED.get(h, ('', '', ''))[:2] != ('XIAO', pin):
                out.append(f'The pin map has {pin} in {h}, and tools/v2_wiring.py has {USED.get(h)}.')
    out += firmware_pins((ROOT / 'firmware/Clover/src/board/Pins.h').read_text(encoding='utf-8'), board)
    lengths = {}
    for _, _, _, colour, mm, _ in wires():
        lengths[colour] = lengths.get(colour, 0) + mm
    for row in rows_after('| From | To | Wire'):
        lengths[row[2]] += int(re.search(r'\d+', row[3])[0])
    for colour, mm in lengths.items():
        if mm > 1500:
            out.append(f'{colour} wire: {mm} mm, and a pack has 2000.')
    return out


def firmware_pins(text, board):
    """The firmware's pins against the holes they're soldered into."""
    out = []
    for word, net in (('supplySense', 'SENSE'), ('sda', 'SDA'), ('scl', 'SCL'), ('ledData', 'DATA_IN')):
        pin, gpio = re.search(rf'\b{word} = (D\d+);\s*// GPIO(\d+)', text).groups()
        if board.get(pin) != int(gpio):
            out.append(f'The firmware has {pin} on GPIO{gpio}, and the pin map on {board.get(pin)}.')
        if [n for part, label, n in USED.values() if part == 'XIAO' and label == pin] != [net]:
            out.append(f'The firmware uses {pin} for {word}, and the board has it on another circuit.')
    return out
