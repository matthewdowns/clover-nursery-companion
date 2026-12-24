"""The Clovers that a reader can build, and what each one takes. It's worked out from the wiring list and the housing, and every
step in pages_build.py says what it's for, so the tags, the routes and the counts in the guide can't drift from them."""
from collections import namedtuple
from itertools import combinations

import facts as f

wiring = f.wiring
Step = namedtuple('Step', 'number need parts wires links')
STEPS = []                                                  # every step of the guide, in order, filled by kit.py
VERSIONS = {                                                # the ones on the page "Your route"
    'The board alone': (), '+ air': ('board',), '+ room light': ('board', 'light'),
    'The base build': ('board', 'light', 'flowers', 'housing'), 'With both extras': ('board', 'light', 'flowers', 'housing', 'quality', 'clock'),
    'Housing without flowers': ('board', 'light', 'housing'), 'Flowers, at the table only': ('board', 'light', 'flowers'),
}
NEED = {                                                    # what a step is for: who does it, and what its tag says
    '': (lambda v: True, ''),
    'board': (lambda v: 'board' in v, ''),
    'light': (lambda v: 'light' in v, 'No light sensor? Skip it.'),
    'quality': (lambda v: 'quality' in v, 'Extra: air quality'),
    'clock': (lambda v: 'clock' in v, 'Extra: only with the housing'),
    'flowers': (lambda v: 'flowers' in v, 'No flowers? Skip it.'),
    'housing': (lambda v: 'housing' in v, 'No housing? Skip it.'),
    'both': (lambda v: 'flowers' in v and 'housing' in v, 'No flowers? Skip it.'),
    'either': (lambda v: 'flowers' in v or 'housing' in v, 'No flowers and no housing? Skip it.'),
    'dark': (lambda v: 'flowers' not in v, 'You build the flowers? Skip it.'),
    'bare': (lambda v: 'housing' not in v, 'You have the housing? Skip it.'),
    'table': (lambda v: 'flowers' in v and 'housing' not in v, 'You have the housing? Skip it.'),
}
STAGE_NEED = {1: '', 2: 'housing', **{n: 'board' for n in range(3, 10)}, 10: 'flowers', 11: 'either', 12: 'housing', 13: 'housing', 14: 'housing', 15: ''}


def stage_of(number):
    return int(number.split('.')[0])


def does(version, step):
    return NEED[STAGE_NEED[stage_of(step.number)]][0](version) and NEED[step.need][0](version)


# ------------------------------------------------------------------ what only the flowers need, from the wiring list
LAMP_HOLES = {h for part in wiring.FOR_LIGHTS for h in (wiring.PARTS[part][2] if part in wiring.PARTS else wiring.LEADS[part])}
LAMP_LINKS = {n for n, (run, _) in enumerate(wiring.LINKS) if len([h for h in run.split() if h not in LAMP_HOLES]) < 2}
LAMP_WIRES = {n for n, (a, b, _) in enumerate(wiring.WIRES) if a in LAMP_HOLES or b in LAMP_HOLES}


def for_lamps(*holes):
    """Whether a check of these holes only makes sense with the flowers."""
    return any(h in LAMP_HOLES for h in holes)


def lamp_reading(a, b):
    """Whether what the meter reads between two holes comes from a part that only the flowers have."""
    between = [p for p, (_, _, pins) in wiring.PARTS.items() if {net for _, net in pins.values()} == {f.USED[a][2], f.USED[b][2]}]
    return for_lamps(a, b) or bool(between) and all(p in wiring.FOR_LIGHTS for p in between)


def links_of(version):
    return [n for n in range(len(wiring.LINKS)) if 'board' in version and ('flowers' in version or n not in LAMP_LINKS)]


def wires_of(version):
    return [n for n in range(len(wiring.WIRES)) if 'board' in version and ('flowers' in version or n not in LAMP_WIRES)]


NUMBER = {'Fuse': f.FUSE, '100k': f.R100K, '47k': f.R47K, '10k': f.R10K, '330': f.R330, '100 uF': f.C100U, '74AHCT14': f.CHIP, '100 nF': f.C100N, '100 nF, small': f.C100N}


def parts_of(version):
    """How many of each part this version takes."""
    v = set(version)
    out = {f.XIAO: 1}
    if 'board' in v:
        out |= {f.BOARD: 1, f.CO2: 1, f.CHARGER: 1, f.BLACK: 1, f.WHITE: 1, f.BLUE: 1, f.ORANGE: 1}
        for part, no in NUMBER.items():
            if 'flowers' in v or part not in wiring.FOR_LIGHTS:
                out[no] = out.get(no, 0) + 1
    if 'light' in v:
        out |= {f.LIGHT: 1, f.QT: 1}
    if 'flowers' in v:
        out[f.JEWEL] = 2
    if 'quality' in v:
        out[f.AIR] = 1
    if 'clock' in v:
        out |= {f.CLOCK: 1, f.CELL: 1}
    if 'housing' in v:
        out |= {f.M2: screws_of(v), f.WALL_SCREW: 2, f.TIE: 1, f.FOAM: 1, f.COVER: 1, f.FILAMENT: 1}
        out |= {no: n for no, (_, n) in f.PRINTED.items()} | {f.P_WASHER: len(f.e.co2_holes()) + ('quality' in v)}
    return out


def screws_of(version):
    leave = {'Clock': 'clock', 'Air quality sensor': 'quality', 'Light sensor': 'light', 'Jewels': 'flowers'}
    return sum(n for what, n in f.SCREWS.items() if what not in leave or leave[what] in version)


def legs_of(version):
    """Cut-off resistor legs that are left for the links."""
    return 2 * sum(1 for one in ('100k', '47k', '10k', '330') if 'flowers' in version or one not in wiring.FOR_LIGHTS)


ALL, NO_LAMPS = VERSIONS['With both extras'], VERSIONS['+ room light']


def both(words, count):
    """A count for a Clover with flowers, and the other one for a Clover without."""
    a, b = count(ALL), count(NO_LAMPS)
    return words.format(a) if a == b else f'{words.format(a)} <b>Without flowers: {b}.</b>'


# ------------------------------------------------------------------ the ground hole for the black tip
def joined(version):
    """The holes that hold solder in this version, in groups that the links and wires join."""
    holes = {h for h, (part, _, net) in f.USED.items() if net and ('flowers' in version or h not in LAMP_HOLES)}
    group = {h: {h} for h in holes}
    pairs = [p for n in links_of(version) for p in zip(*[[h for h in wiring.LINKS[n][0].split() if h in holes][k:] for k in (0, 1)])]
    for a, b in pairs + [wiring.WIRES[n][:2] for n in wires_of(version)]:
        together = group[a] | group[b]
        for h in together:
            group[h] = together
    return group


def apart(a, b):
    (ax, ay), (bx, by) = wiring.grid(a), wiring.grid(b)
    return ((ax - bx) ** 2 + (ay - by) ** 2) ** .5 * wiring.PITCH


HOT = [h for h, (_, _, net) in f.USED.items() if net in ('5V', '5V_LIGHTS', '3V3')]
_common = joined(ALL)[f.where('XIAO', 'GND')] & joined(NO_LAMPS)[f.where('XIAO', 'GND')]
GROUND = max(sorted(_common), key=lambda h: (round(min(apart(h, one) for one in HOT), 1), min(apart(h, one) for one in HOT if f.USED[one][2] != '3V3')))
GROUND_FAR = min(apart(GROUND, one) for one in HOT if f.USED[one][2] != '3V3')


# ------------------------------------------------------------------ the two sensor readings, for every order
def pull(*names):
    """The two resistors that the boards add side by side, in kilohms, worked out from the readings in wiring.md."""
    return 1 / sum(1 / OWN[n] for n in names)


import re                                                                    # noqa: E402
READ = [float(x) for x in re.findall(r'\*\*([\d.]+) kΩ\*\*', re.search(r'\*\*In ohms,\*\* from Q4.*', f.SOURCE)[0])]
OWN = {'co2': READ[0], **{n: 1 / (1 / b - 1 / a) for n, a, b in zip(('light', 'quality', 'clock'), READ, READ[1:])}}


def runs(numbers):
    """1, 3, 4, 5 as "1, 3 to 5"."""
    out, row = [], []
    for n in [*sorted(numbers), None]:
        if row and n != row[-1] + 1 if n is not None else True:
            if row:
                out.append(str(row[0]) if len(row) == 1 else f'{row[0]} to {row[-1]}' if len(row) > 2 else f'{row[0]}, {row[1]}')
            row = []
        row.append(n)
    return ', '.join(out)


def route(version):
    """The stages of a version, and the steps in them to skip."""
    mine = [s for s in STEPS if does(version, s)]
    stages = sorted({stage_of(s.number) for s in mine})
    skip = [s.number for s in STEPS if stage_of(s.number) in stages and s not in mine]
    return stages, skip


def lines():
    """For facts.txt: a change in any route or count shows up there."""
    out = ['Versions', f'black tip | {GROUND}']
    for name, v in VERSIONS.items():
        stages, skip = route(v)
        parts = ', '.join(f'{no} × {n}' for no, n in sorted(parts_of(v).items()))
        out.append(f'{name} | stages {runs(stages)} | skip {", ".join(skip) or "none"} | {len(links_of(v))} links, {len(wires_of(v))} wires | {parts}')
    return out


def faults():
    """Whether each version, followed step by step, gets every part, wire and link that it needs, and no other."""
    out = []
    said = wiring.for_lights(f.USED)
    letters, numbers = {wiring.letter(n) for n in LAMP_LINKS}, {str(n + 1) for n in LAMP_WIRES}
    for words, mine in zip(said, (letters, numbers)):
        spread = set()
        for one in re.split(r', | and ', words):
            a, *b = one.split(' to ')
            spread |= {a} if not b else {chr(c) for c in range(ord(a), ord(b[0]) + 1)} if a.isalpha() else {str(n) for n in range(int(a), int(b[0]) + 1)}
        if spread != mine:
            out.append(f'tools/v2_wiring.py says "{words}" are only for the lights, and the guide says {sorted(mine)}.')
    extras = ('light', 'flowers', 'housing', 'quality', 'clock')
    every = [()] + [('board', *some) for n in range(len(extras) + 1) for some in combinations(extras, n) if 'clock' not in some or 'housing' in some]
    for v in every:
        name = next((k for k, x in VERSIONS.items() if set(x) == set(v)), ', '.join(v))
        mine = [s for s in STEPS if does(v, s)]
        got = {}
        for s in mine:
            for no, count in s.parts:
                got[no] = max(got.get(no, 0), 1) if isinstance(count, str) else got.get(no, 0) + count
        want = parts_of(v)
        for no in sorted({*got, *want}):
            if got.get(no, 0) != want.get(no, 0):
                out.append(f'{name}: the steps take {got.get(no, 0)} of part {no}, {f.name(no)}, and this Clover needs {want.get(no, 0)}.')
        for what, wanted, lamps in (('wires', wires_of(v), LAMP_WIRES), ('links', links_of(v), LAMP_LINKS)):
            seen = [n for s in mine for n in getattr(s, what)]
            if not set(wanted) <= set(seen):
                out.append(f'{name}: no step solders {what} {sorted(set(wanted) - set(seen))}.')
            for s in mine:
                if getattr(s, what) and 'flowers' not in v and set(getattr(s, what)) <= lamps and not set(s.wires + s.links) - set(getattr(s, what)):
                    out.append(f'{name}: step {s.number} has only {what} for the flowers, and no tag.')
        if v:
            group = joined(v)
            for net in wiring.NETS:
                pieces = {frozenset(group[h]) for h in group if f.USED[h][2] == net}
                if len(pieces) > 1:
                    out.append(f'{name}: {net} is in {len(pieces)} pieces.')
        if 'housing' not in v and any(no == f.CELL for no in got):
            out.append(f'{name}: a coin cell without a cover in front of it.')
        saved, forgot = [any(s.number == n for s in mine) for n in ('11.1', '13.8')], any(s.number == '11.8' for s in mine)
        if saved[0] and not (saved[1] or forgot):
            out.append(f'{name}: step 11.1 saves the home Wi-Fi, and nothing forgets it before stage 15.')
    for n in range(1, len(READ) + 1):
        if round(pull(*list(OWN)[:n]), 1) != READ[n - 1]:
            out.append(f'The readings in wiring.md don\'t fit together at {READ[n - 1]} kΩ.')
    if GROUND_FAR < 10:
        out.append(f'The black tip on {GROUND} is only {GROUND_FAR:.1f} mm from 5 V.')
    if not any(one in f.SOURCE for one in (f'The black probe is on **{GROUND}**',)):
        out.append(f'wiring.md has the black probe on another hole than {GROUND}.')
    return out
