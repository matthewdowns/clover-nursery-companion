#!/usr/bin/env python3
"""Draw the v2 perfboard pictures and check the wiring guide, all from the tables below.

PARTS and LEADS say which hole each pin uses and its net. LINKS and WIRES join them. Every picture,
and the tables in docs/v2/wiring.md, come from those lists, so they can't disagree.

Run it with no arguments to check everything, then rewrite the pictures and the guide's tables.
Run it with --check to compare without writing. It stops if two nets share a hole, a net isn't
fully joined, a wire joins two nets, or a bare link meets a wire or a joint of another net."""
import argparse
import heapq
import html
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GUIDE = ROOT / "docs" / "v2" / "wiring.md"
PICTURES = ROOT / "docs" / "v2" / "images" / "wiring"

COLS = "ABCDEFGHIJKLMNOPQRST"
ROWS = 14
PITCH = 2.54  # mm
# The housing's coordinates, in mm: the board's bottom-left corner, its size, and hole A1 from that corner.
BOARD_X, BOARD_Y, BOARD_W, BOARD_H = -23.65, 46.0, 60.0, 40.0
A1_X, A1_Y = 5.87, 3.49
SCREWS = [(x, y) for x in (2.0, 58.0) for y in (2.0, 38.0)]

# Net: (name in the guide, wire colour, drawn colour, kind)
NETS = {
    "5V": ("5 V from the XIAO", "Orange", "#d9660a", "5v"),
    "5V_LIGHTS": ("5 V after the fuse", "Orange", "#d9660a", "5v"),
    "GND": ("Ground", "Black", "#111111", "gnd"),
    "3V3": ("3.3 V", "White", "#b0126f", "3v3"),
    "SDA": ("SDA", "Blue", "#1d5fbf", "signal"),
    "SCL": ("SCL", "Blue", "#1d5fbf", "signal"),
    "SENSE": ("Supply sense", "-", "#0c7a43", "signal"),
    "DATA_IN": ("Light data, 3.3 V", "-", "#0c7a43", "signal"),
    "DATA_MID": ("Inside the buffer", "-", "#0c7a43", "signal"),
    "DATA_5V": ("Light data, 5 V", "-", "#0c7a43", "signal"),
    "LIGHT_DATA": ("Light data, to the lights", "Blue", "#1d5fbf", "signal"),
    "SPARE_A": ("Unused gate, held still", "-", "#0c7a43", "signal"),
    "SPARE_B": ("Unused gate, held still", "-", "#0c7a43", "signal"),
}

# Name: ((x0, x1, y0, y1) of its body in mm, fill, {hole: (pin label, net)}). An empty net is a pin left alone.
# Every part is on the front. hardware/v2/parts.py reads this list too, so the housing is checked against the same places.
PARTS = {
    "XIAO": ((-8.89, 8.89, 46.6, 67.55), "#dcebe0", {
        "E1": ("5V", "5V"), "E2": ("GND", "GND"), "E3": ("3V3", "3V3"), "E4": ("D10", ""), "E5": ("D9", ""),
        "E6": ("D8", ""), "E7": ("D7", "DATA_IN"),
        "K1": ("D0", "SENSE"), "K2": ("D1", ""), "K3": ("D2", ""), "K4": ("D3", ""), "K5": ("D4", "SDA"),
        "K6": ("D5", "SCL"), "K7": ("D6", "")}),
    "Fuse": ((-18.94, -11.54, 50.9, 63.6), "#f7ecc0", {
        "C1": ("either leg", "5V"), "A1": ("either leg", "5V_LIGHTS")}),
    "100k": ((12.09, 18.39, 48.24, 50.74), "#ece7da", {
        "L1": ("either leg", "SENSE"), "P1": ("either leg", "5V")}),
    "47k": ((13.36, 19.66, 50.78, 53.28), "#ece7da", {
        "L2": ("either leg", "SENSE"), "Q2": ("either leg", "GND")}),
    "100 nF, small": ((10.45, 14.95, 53.32, 55.82), "#f7ecc0", {
        "L3": ("either leg", "SENSE"), "N3": ("either leg", "GND")}),
    "10k": ((-15.85, -9.55, 68.56, 71.06), "#ece7da", {
        "E9": ("either leg", "DATA_IN"), "A9": ("either leg", "GND")}),
    "330": ((1.93, 8.23, 68.56, 71.06), "#ece7da", {
        "H9": ("either leg", "DATA_5V"), "L9": ("either leg", "LIGHT_DATA")}),
    "100 uF": ((13.31, 19.71, 56.3, 67.5), "#e9e6f3", {
        "N9": ("long leg, +", "5V_LIGHTS"), "O9": ("striped side, -", "GND")}),
    "74AHCT14": ((-9.8, 9.8, 72.96, 79.36), "#e3e0f0", {
        "E10": ("1", "DATA_IN"), "F10": ("2", "DATA_MID"), "G10": ("3", "DATA_MID"), "H10": ("4", "DATA_5V"),
        "I10": ("5", "DATA_5V"), "J10": ("6", ""), "K10": ("7", "GND"), "K13": ("8", ""), "J13": ("9", "SPARE_B"),
        "I13": ("10", "SPARE_B"), "H13": ("11", "SPARE_A"), "G13": ("12", "SPARE_A"), "F13": ("13", "5V_LIGHTS"),
        "E13": ("14", "5V_LIGHTS")}),
    "100 nF": ((-13.95, -11.45, 75.14, 79.64), "#f7ecc0", {
        "C13": ("either leg", "5V_LIGHTS"), "C11": ("either leg", "GND")}),
}
# Wires that leave the board. Lead: {hole: (label, net)}. Each sensor has a column of its own, in the same order.
BUS = {4: ("3V3", "3V3"), 5: ("SDA", "SDA"), 6: ("SCL", "SCL"), 7: ("GND", "GND")}
SENSORS = {"Q": "CO₂", "R": "Light", "S": "Air", "T": "Clock"}
WORDS = {"CO₂": "CO₂, temperature and humidity", "Light": "Room light", "Air": "Air quality", "Clock": "Clock"}
VALUES = {"100k": "100 kΩ", "47k": "47 kΩ", "10k": "10 kΩ", "330": "330 Ω", "100 uF": "100 µF", "100 nF, small": "100 nF"}
LEADS = {"Lights": {"A14": ("5 V", "5V_LIGHTS"), "A13": ("data", "LIGHT_DATA"), "A12": ("GND", "GND")}}
LEADS |= {name: {f"{c}{r}": pin for r, pin in BUS.items()} for c, name in SENSORS.items()}

# The back, in the order it is soldered: (holes, step). Bare links are straight, or run between neighbours.
LINKS = [
    ("E1 C1", 1), ("C13 E13 F13", 1),
    ("K1 L1 L2 L3", 2), ("E7 E9 E10", 2), ("F10 G10", 2), ("H9 H10 I10", 2), ("G13 H13", 2), ("I13 J13", 2),
    ("Q4 R4 S4 T4", 2), ("Q5 R5 S5 T5", 2), ("Q6 R6 S6 T6", 2), ("Q7 R7 S7 T7", 2),
]
WIRES = [
    ("E1", "P1", 1), ("A1", "C13", 1), ("C13", "A14", 1), ("E13", "N9", 1),
    ("E2", "A9", 1), ("A9", "A12", 1), ("A9", "C11", 1), ("C11", "K10", 1), ("K10", "O9", 1),
    ("E2", "N3", 1), ("N3", "Q2", 1), ("Q2", "Q7", 1),
    ("E3", "Q4", 2), ("K5", "Q5", 2), ("K6", "Q6", 2), ("L9", "A13", 2),
]
STEPS = {1: "5 V and ground", 2: "signals and sensors"}
# Parts that only the lights need. A builder who adds the lights later leaves them out.
FOR_LIGHTS = ("Fuse", "10k", "330", "100 uF", "74AHCT14", "100 nF", "Lights")
# Holes that must not beep together, and what happens if they're joined. Each pair stands for its two circuits,
# wherever on the board they meet.
BRIDGES = [
    ("E1-E2 E2-E3", "The charger or the 3.3 V is shorted"),
    ("E1-E3", "5 V destroys the XIAO and the sensors"),
    ("E10-F10", "5 V reaches XIAO pin D7 and can destroy it"),
    ("N9-O9", "The lights' 5 V is shorted"),
    ("F13-G13 G10-H10 H13-I13 I10-J10 J10-K10 J13-K13", "The chip overheats"),
    ("A12-A13 A13-A14", "The lights stay dark"),
    ("Q4-Q5 Q5-Q6 Q6-Q7", "No sensor answers"),
]


# ------------------------------------------------------------------ checks
def grid(hole):
    """Column 0 to 19 and row 1 to 14."""
    return COLS.index(hole[0]), int(hole[1:])


def pairs(run):
    run = run.split()
    return list(zip(run, run[1:]))


def letter(n):
    """Links are lettered and wires are numbered, so the two can't be mixed up."""
    return "abcdefghijklmnopqrstuvwxyz"[n]


def holes():
    """Every used hole, as {hole: (part, pin label, net)}, and the faults found on the way."""
    used, faults = {}, []
    for part, pins in [(n, row[2]) for n, row in PARTS.items()] + list(LEADS.items()):
        for hole, (label, net) in pins.items():
            if hole[0] not in COLS or not hole[1:].isdigit() or not 1 <= int(hole[1:]) <= ROWS:
                faults.append(f"{part}: there is no hole {hole}")
            elif hole in used:
                other = used[hole]
                faults.append(f"Hole {hole} is used by {other[0]} ({other[2] or 'open'}) and {part} ({net or 'open'})")
            elif net and net not in NETS:
                faults.append(f"{part}: unknown net {net}")
            else:
                used[hole] = (part, label, net)
    return used, faults


def check():
    used, faults = holes()
    parent = {hole: hole for hole, (_, _, net) in used.items() if net}

    def find(hole):
        while parent[hole] != hole:
            hole = parent[hole]
        return hole

    ends = {}
    runs = [(f"Link {letter(n)}", [(a, b)]) for n, (holes_, _) in enumerate(LINKS) for a, b in pairs(holes_)]
    for name, joins in runs + [(f"Wire {n}", [(a, b)]) for n, (a, b, _) in enumerate(WIRES, 1)]:
        for a, b in joins:
            missing = [h for h in (a, b) if h not in parent]
            if missing:
                faults.append(f"{name}, {a} to {b}: {missing[0]} is empty or is a pin to leave alone")
                continue
            if used[a][2] != used[b][2]:
                faults.append(f"{name} joins two nets: {a} is {used[a][2]} and {b} is {used[b][2]}")
                continue
            if find(a) == find(b):
                faults.append(f"{name}, {a} to {b}, isn't needed: they are joined already")
            parent[find(a)] = find(b)
            for h in (a, b):
                ends[h] = ends.get(h, 0) + 1
    for n, (holes_, _) in enumerate(LINKS):
        for a, b in pairs(holes_):
            (ax, ay), (bx, by) = grid(a), grid(b)
            if ax != bx and ay != by:
                faults.append(f"Link {letter(n)}, {a} to {b}, isn't straight")
            for hole in used:
                x, y = grid(hole)
                if hole not in (a, b) and min(ax, bx) <= x <= max(ax, bx) and min(ay, by) <= y <= max(ay, by):
                    faults.append(f"Link {letter(n)}, {a} to {b}, is bare and runs over {hole}")
    for hole, count in ends.items():
        if count > 4:
            faults.append(f"{hole} has {count} ends to solder; 4 is the most that fits")
    for net in NETS:
        groups = {}
        for hole in parent:
            if used[hole][2] == net:
                groups.setdefault(find(hole), []).append(hole)
        if len(groups) != 1:
            faults.append(f"{net} is in {len(groups)} pieces: " + "; ".join(", ".join(g) for g in groups.values()))

    def circuit(hole):
        part, label, net = used[hole]
        return net or f"{part} {label}"

    tested = set()
    for run, _ in BRIDGES:
        for a, b in (pair.split("-") for pair in run.split()):
            if a not in used or b not in used or circuit(a) == circuit(b) or frozenset((circuit(a), circuit(b))) in tested:
                faults.append(f"{a} and {b} don't need a bridge check")
            else:
                tested.add(frozenset((circuit(a), circuit(b))))
    # Nothing drives the XIAO's unused pins, and they aren't there yet when the others are tested.
    wired = [h for h, (part, _, net) in used.items() if net or part != "XIAO"]
    for a in wired:
        for b in wired:
            (ax, ay), (bx, by) = grid(a), grid(b)
            if a < b and abs(ax - bx) + abs(ay - by) == 1 and circuit(a) != circuit(b):
                if frozenset((circuit(a), circuit(b))) not in tested:
                    faults.append(f"{a} and {b} are neighbours on two circuits and aren't in BRIDGES")
    return used, faults


# ------------------------------------------------------------------ wire routes, for the back pictures
FINE = 5  # Routing steps for each hole-to-hole gap
POST = 3.7 / PITCH  # The base's screw posts are 5 mm across, 0.3 mm further in than the holes; leave room for them and half a wire


def to_grid(x, y):
    """Housing millimetres to columns and rows."""
    return (x - BOARD_X - A1_X) / PITCH, (y - BOARD_Y - A1_Y) / PITCH + 1


def routes(used):
    """A path for each wire that passes no other used hole and never runs along another wire."""
    taken = {(grid(h)[0] * FINE, grid(h)[1] * FINE) for h in used}
    posts = [to_grid(BOARD_X + x, BOARD_Y + y) for x, y in SCREWS]
    bare = {}  # Every routing step under a bare link, and its net. No wire of another net may pass there: only its insulation would keep the two apart.
    for run, _ in LINKS:
        for a, b in pairs(run):
            (ax, ay), (bx, by) = [(grid(h)[0] * FINE, grid(h)[1] * FINE) for h in (a, b)]
            bare |= {(x, y): used[a][2] for x in range(min(ax, bx), max(ax, bx) + 1) for y in range(min(ay, by), max(ay, by) + 1)}
    beside = {}  # (node, axis): how many wires already run that way within half a gap of it
    crossing = {}  # node: the one axis another wire runs through it on, or "bend"

    def cost(node, net):
        x, y = node[0] / FINE, node[1] / FINE
        if not -1.6 <= x <= 20.6 or not 0.2 <= y <= ROWS + 0.8:
            return None
        if bare.get(node, net) != net:
            return None
        extra = 3.0 if node in bare else 0.0
        if any((x - px) ** 2 + (y - py) ** 2 < POST ** 2 for px, py in posts):
            return None
        near = min(abs(x - round(x)), 0.5), min(abs(y - round(y)), 0.5)
        if max(near) < 0.25 and (round(x) * FINE, round(y) * FINE) in taken:
            return None  # Over a joint
        return extra

    found = {}
    order = sorted(range(len(WIRES)), key=lambda i: sum(abs(p - q) for p, q in zip(*map(grid, WIRES[i][:2]))))
    for i in order:
        a, b = [(grid(h)[0] * FINE, grid(h)[1] * FINE) for h in WIRES[i][:2]]
        queue, best, back = [(0, a, None)], {(a, None): 0}, {}
        goal = None
        while queue:
            _, node, axis = heapq.heappop(queue)
            here = best[node, axis]
            if node == b:
                goal = (node, axis)
                break
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                to, turn = (node[0] + dx, node[1] + dy), "x" if dx else "y"
                if (node, axis) in back and back[node, axis][0] == to:
                    continue
                if node in crossing and node != a and (turn != axis or crossing[node] in (axis, "bend")):
                    continue
                if to in crossing and to != b and crossing[to] in (turn, "bend"):
                    continue
                near_end = any(abs(to[0] - e[0]) + abs(to[1] - e[1]) <= 2 for e in (a, b))
                extra = 0.0 if near_end else cost(to, used[WIRES[i][0]][2])
                if extra is None:
                    continue
                total = here + 1 + extra + (4 if axis and turn != axis else 0) + (5 if to in crossing else 0) + 3 * beside.get((to, turn), 0)
                if total < best.get((to, turn), 1e9):
                    best[to, turn] = total
                    back[to, turn] = (node, axis)
                    heapq.heappush(queue, (total + abs(to[0] - b[0]) + abs(to[1] - b[1]), to, turn))
        if goal is None:
            sys.exit(f"Can't draw wire {i + 1}, {WIRES[i][0]} to {WIRES[i][1]}, without running over another joint")
        path = [goal]
        while path[-1] in back:
            path.append(back[path[-1]])
        path.reverse()
        for k in range(1, len(path) - 1):
            node, axis = path[k]
            for off in (-2, -1, 1, 2):
                near = (node[0] + off, node[1]) if axis == "y" else (node[0], node[1] + off)
                beside[near, axis] = beside.get((near, axis), 0) + 1
            crossing[node] = "bend" if path[k + 1][1] != axis or node in crossing else axis
        found[i] = [(x / FINE, y / FINE) for (x, y), _ in path]
    return [found[i] for i in range(len(WIRES))]


def crossings(used, paths):
    """Every place where a bare link meets a wire of another net. The joints under a link are tested in check()."""
    faults = []
    for n, (run, _) in enumerate(LINKS):
        for a, b in pairs(run):
            (ax, ay), (bx, by) = grid(a), grid(b)
            for i, path in enumerate(paths):
                net = used[WIRES[i][0]][2]
                if net != used[a][2] and any(min(ax, bx) <= x <= max(ax, bx) and min(ay, by) <= y <= max(ay, by) for x, y in path):
                    faults.append(f"Link {letter(n)}, {a} to {b}, is bare and crosses wire {i + 1}: {used[a][2]} and {net}")
    return faults


# ------------------------------------------------------------------ pictures
UNIT = 52  # Pixels for each hole-to-hole gap
EDGE = 78  # Pixels around the board
HEAD = 84  # Pixels for the title
FOOT = 74  # Pixels for the key
SCALE = UNIT / PITCH
WIDTH = round(BOARD_W * SCALE + 2 * EDGE)
HEIGHT = round(BOARD_H * SCALE + HEAD + 2 * 40 + FOOT)
INK = "#1c1c1c"


class Picture:
    def __init__(self, title, subtitle, mirrored, description):
        self.mirrored = mirrored
        self.out = [
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" width="{WIDTH}" height="{HEIGHT}" '
            f'font-family="Helvetica, Arial, sans-serif" role="img">',
            f"<title>{html.escape(title)}</title><desc>{html.escape(description)}</desc>",
            f'<rect width="{WIDTH}" height="{HEIGHT}" fill="#fff"/>']
        self.text(EDGE, 34, title, 28, bold=True, anchor="start")
        self.text(EDGE, 62, subtitle, 20, anchor="start")

    def mm(self, x, y):
        """Housing millimetres to pixels. The back view is the front view turned over, left to right."""
        across = x - BOARD_X
        if self.mirrored:
            across = BOARD_W - across
        return EDGE + across * SCALE, HEAD + 40 + (BOARD_H - (y - BOARD_Y)) * SCALE

    def at(self, col, row):
        return self.mm(BOARD_X + A1_X + PITCH * col, BOARD_Y + A1_Y + PITCH * (row - 1))

    def add(self, line):
        self.out.append(line)

    def text(self, x, y, words, size, bold=False, anchor="middle", colour=INK, turn=0, halo=False):
        extra = f' transform="rotate({turn} {x:.1f} {y:.1f})"' if turn else ""
        extra += ' font-weight="bold"' if bold else ""
        extra += ' stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke"' if halo else ""
        self.add(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" text-anchor="{anchor}" fill="{colour}"{extra}>'
                 f"{html.escape(words)}</text>")

    def box(self, rect, fill, dashed=False, opacity=1.0):
        (ax, ay), (bx, by) = self.mm(rect[0], rect[2]), self.mm(rect[1], rect[3])
        dash = ' stroke-dasharray="9 6"' if dashed else ""
        self.add(f'<rect x="{min(ax, bx):.1f}" y="{min(ay, by):.1f}" width="{abs(bx - ax):.1f}" '
                 f'height="{abs(by - ay):.1f}" rx="7" fill="{fill}" fill-opacity="{opacity}" stroke="{INK}" '
                 f'stroke-width="2"{dash}/>')

    def line(self, points, colour, width, dash="", halo=0):
        d = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in points)
        style = f'fill="none" stroke-linejoin="round" stroke-linecap="{"butt" if dash else "round"}"'
        if halo:
            self.add(f'<path d="{d}" {style} stroke="#fff" stroke-width="{width + halo}"/>')
        self.add(f'<path d="{d}" {style} stroke="{colour}" stroke-width="{width}"'
                 + (f' stroke-dasharray="{dash}"' if dash else "") + "/>")

    def board(self):
        x, y = self.mm(BOARD_X + (BOARD_W if self.mirrored else 0), BOARD_Y + BOARD_H)
        self.add(f'<rect x="{x:.1f}" y="{y:.1f}" width="{BOARD_W * SCALE:.1f}" height="{BOARD_H * SCALE:.1f}" rx="10" '
                 f'fill="#fbf9f3" stroke="{INK}" stroke-width="3"/>')
        for sx, sy in SCREWS:
            x, y = self.mm(BOARD_X + sx, BOARD_Y + sy)
            self.add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{1.1 * SCALE:.1f}" fill="#fff" stroke="{INK}" stroke-width="2"/>')
        top, bottom = HEAD + 30, HEAD + 40 + BOARD_H * SCALE + 36
        for c, name in enumerate(COLS):
            x = self.at(c, 1)[0]
            for y in (top, bottom):
                self.text(x, y, name, 21, bold=True)
        for r in range(1, ROWS + 1):
            y = self.at(0, r)[1] + 7
            for x in (EDGE - 26, WIDTH - EDGE + 26):
                self.text(x, y, str(r), 21, bold=True)
            for c in range(len(COLS)):
                hx, hy = self.at(c, r)
                self.add(f'<circle cx="{hx:.1f}" cy="{hy:.1f}" r="6" fill="#fff" stroke="#b9b2a0" stroke-width="1.5"/>')

    def pad(self, hole, net, faint=False):
        x, y = self.at(*grid(hole))
        kind = NETS[net][3] if net else ""
        fill, ink = {"5v": ("#f7b267", INK), "gnd": ("#111", "#fff"), "": ("#fff", "#777")}.get(kind, ("#fff", INK))
        if faint:
            fill, ink = "#fff", "#8a8a8a"
        stroke = "#9a9a9a" if faint or not net else INK
        dash = ' stroke-dasharray="4 3"' if not net else ""
        self.add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="16.5" fill="{fill}" stroke="{stroke}" stroke-width="2"{dash}/>')
        if kind == "3v3" and not faint:
            self.add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="20" fill="none" stroke="{INK}" stroke-width="2"/>')
        self.text(x, y + 5, hole, 14.5, bold=not faint, colour=ink)

    def key(self, entries):
        x, y = EDGE, HEIGHT - 26
        for shape, words in entries:
            if shape[0] == "pad":
                dash = ' stroke-dasharray="4 3"' if shape[1] == "#fff" and shape[2] == "open" else ""
                self.add(f'<circle cx="{x + 14}" cy="{y - 6}" r="13" fill="{shape[1]}" stroke="{INK}" stroke-width="2"{dash}/>')
                if shape[2] == "ring":
                    self.add(f'<circle cx="{x + 14}" cy="{y - 6}" r="17" fill="none" stroke="{INK}" stroke-width="2"/>')
                x += 38
            elif shape[0] == "line":
                self.line([(x, y - 6), (x + 52, y - 6)], shape[1], shape[2], shape[3])
                x += 62
            self.text(x, y, words, 18, anchor="start")
            x += len(words) * 9.1 + 26

    def done(self):
        return "\n".join(self.out + ["</svg>"]) + "\n"


PAD_KEY = [(("pad", "#f7b267", ""), "5 V"), (("pad", "#111", ""), "ground"), (("pad", "#fff", "ring"), "3.3 V"), (("pad", "#fff", ""), "signal"),
           (("pad", "#fff", "open"), "pin with no wire")]


def front(used):
    p = Picture("Front: the parts side", "Cable side down. Column A is on the left. Every pin shows its hole name.", False,
                "Where each part goes on the front of the perfboard, with the name of every hole used.")
    p.board()
    for rect, fill, _ in PARTS.values():
        p.box(rect, fill, opacity=0.9)
    p.box((-4.5, 4.5, 45.0, 52.4), "#c3ccd0")
    for x in (-4.24, 4.24):
        p.box((x - 1.2, x + 1.2, 65.2, 67.2), "#fff")
    p.box((18.6, 19.71, 56.3, 67.5), "#555")  # The capacitor's stripe, on the side of its - leg
    x, y = p.mm(-9.8, 76.16)
    p.add(f'<path d="M{x:.1f} {y - 15:.1f} a15 15 0 0 1 0 30 z" fill="#fff" stroke="{INK}" stroke-width="2"/>')
    for rect, _, pins in PARTS.values():  # Legs, from each body to its holes
        for hole in pins:
            c, r = grid(hole)
            hx, hy = BOARD_X + A1_X + PITCH * c, BOARD_Y + A1_Y + PITCH * (r - 1)
            ex, ey = min(max(hx, rect[0]), rect[1]), min(max(hy, rect[2]), rect[3])
            p.line([p.mm(ex, ey), p.mm(hx, hy)], "#777", 4)
    for hole, (_, _, net) in used.items():
        p.pad(hole, net)

    def name(x, y, words, size=19, turn=0, bold=True):
        px, py = p.mm(x, y)
        p.text(px, py, words, size, bold=bold, turn=turn, halo=True)

    name(0, 58.6, "XIAO")
    name(0, 56.6, "ESP32-C5")
    name(0, 48.6, "USB-C jack", 16)
    name(-3.4, 63.6, "Boot", 15)
    name(3.0, 63.6, "Reset", 15, bold=False)
    name(-4.24, 65.9, "B", 17)  # The letters printed beside the buttons
    name(4.24, 65.9, "R", 17)
    name(-15.24, 58.0, "0.25 A fuse", turn=-90)
    name(0, 75.8, "74AHCT14")
    name(-5.6, 75.85, "notch", 15, bold=False)
    name(15.24, 49.1, "100k", 15)
    name(16.4, 51.65, "47k", 15)
    name(12.7, 54.2, "100 nF", 14)
    name(-12.7, 69.4, "10k", 15)
    name(5.08, 69.4, "330", 15)
    name(16.0, 61.5, "100 uF", turn=-90)
    name(-12.4, 77.4, "100 nF", 14, turn=-90)
    name(-19.6, 76.6, "Lights", 17, turn=-90)
    name(26.67, 69.2, "Sensors", 17)
    for hole, (part, label, net) in used.items():
        c, r = grid(hole)
        hx, hy = p.at(c, r)
        if part == "XIAO":
            p.text(hx + (26 if c == 4 else -26), hy + 6, label, 16, bold=bool(net), anchor="start" if c == 4 else "end",
                   colour=INK if net else "#777")
        elif part == "74AHCT14":
            p.text(hx, hy + (34 if r == 13 else -24), label, 15, colour=INK if net else "#777")
        elif part == "100 uF":
            p.text(hx, hy - 21, "+" if "+" in label else "-", 22, bold=True, halo=True)
        elif part == "Lights":
            p.text(hx + 23, hy + 6, label, 15, bold=True, anchor="start", halo=True)
        elif part in SENSORS.values():
            if r == 7:
                p.text(hx, hy - 24, part, 14, bold=True, halo=True)
            if c == 19:
                p.text(hx + 23, hy + 6, label, 15, bold=True, anchor="start", halo=True)
    p.key(PAD_KEY)
    return p.done()


STYLE = {"5v": (8, ""), "gnd": (5, ""), "3v3": (6, "3 4"), "signal": (5, "13 5")}


def back(used, paths, steps, title, subtitle):
    """The back, mirrored. The links and wires in `steps` are drawn in full, with their letters and numbers."""
    p = Picture(title, subtitle, True, "Wires on the back of the perfboard, seen from the back, so column A is on the right.")
    p.board()
    shown = [i for i, w in enumerate(WIRES) if w[2] in steps]
    links = [n for n, (_, step) in enumerate(LINKS) if step in steps]
    touched = {h for i in shown for h in WIRES[i][:2]} | {h for n in links for h in LINKS[n][0].split()}
    pixels = [[p.at(*point) for point in path] for path in paths]
    runs = {n: [p.at(*grid(h)) for h in LINKS[n][0].split()] for n in links}
    for points in runs.values():
        p.line(points, INK, 13)
        p.line(points, "#cfcfcf", 9)
    for i in shown:
        width, dash = STYLE[NETS[used[WIRES[i][0]][2]][3]]
        p.line(pixels[i], NETS[used[WIRES[i][0]][2]][2], width, dash, halo=6)
    for hole, (_, _, net) in used.items():
        p.pad(hole, net, faint=hole not in touched)
    pads = [p.at(*grid(h)) for h in used]
    placed = []
    for n, points in runs.items():  # A link's letter sits beside its first gap, on the side with more room
        (ax, ay), (bx, by) = points[:2]
        mx, my = (ax + bx) / 2, (ay + by) / 2
        spots = [(mx + s * 27, my) if abs(ax - bx) < 1 else (mx, my + s * 25) for s in (1, -1)]
        if abs(ax - bx) + abs(ay - by) > 1.5 * UNIT:
            spots = [(mx, my)]
        x, y = max(spots, key=lambda q: min(((q[0] - x) ** 2 + (q[1] - y) ** 2) ** 0.5 for x, y in pads))
        placed.append((x, y))
        p.add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="11.5" fill="#fff" stroke="{INK}" stroke-width="2"/>')
        p.text(x, y + 5.5, letter(n), 17, bold=True)
    # Each number goes where its wire has the most room around it.
    for i in sorted(shown, key=lambda i: len(paths[i])):
        def room(spot):
            others = [min(abs(spot[0] - x) + abs(spot[1] - y) for x, y in pixels[k]) for k in shown if k != i]
            gap = min([((spot[0] - x) ** 2 + (spot[1] - y) ** 2) ** 0.5 for x, y in pads + placed + placed] + [99])
            return min(gap, 46) * 2 + min(min(others + [99]), 30)

        x, y = max(pixels[i][1:-1], key=room)
        placed.append((x, y))
        colour = NETS[used[WIRES[i][0]][2]][2]
        p.add(f'<rect x="{x - 14:.1f}" y="{y - 11:.1f}" width="28" height="22" rx="6" fill="#fff" stroke="{colour}" stroke-width="2.5"/>')
        p.text(x, y + 6, str(i + 1), 17, bold=True)
    lines = {"5v": ("#d9660a", "5 V"), "gnd": ("#111", "ground"), "3v3": ("#b0126f", "3.3 V"), "signal": ("#1d5fbf", "signal")}
    kinds = [k for k in lines if any(NETS[used[WIRES[i][0]][2]][3] == k for i in shown)]
    p.key([(("line", lines[k][0], *STYLE[k]), lines[k][1]) for k in kinds]
          + [(("line", "#9a9a9a", 9, ""), "bare link (letter)"), (("none",), "Number: insulated wire")])
    return p.done()


# ------------------------------------------------------------------ the guide's tables
def length(path):
    """A cutting length in mm: the drawn route, plus 15 mm to strip and place, rounded up to 5."""
    return int(-(-((len(path) - 1) / FINE * PITCH + 15) // 5) * 5)


def for_lights(used):
    """The links and wires that join nothing once the parts in FOR_LIGHTS are left out, as "a, b and d to h"."""
    names = [letter(n) for n in range(len(LINKS))] + [str(n) for n in range(1, len(WIRES) + 1)]
    joins = [pairs(run) for run, _ in LINKS] + [[(a, b)] for a, b, _ in WIRES]
    edges = [(n, set(pair)) for n, run in enumerate(joins) for pair in run]
    loose = True
    while loose:  # Take away each one that ends at such a part and leads nowhere else
        ends = [hole for _, pair in edges for hole in pair]
        loose = {hole for hole in ends if ends.count(hole) == 1 and used[hole][0] in FOR_LIGHTS}
        edges = [edge for edge in edges if not edge[1] & loose]
    needed = {n for n, _ in edges}
    said = []
    for kind in (range(len(LINKS)), range(len(LINKS), len(names))):
        runs = []
        for n in (n for n in kind if n not in needed):
            if runs and n == runs[-1][-1] + 1:
                runs[-1].append(n)
            else:
                runs.append([n])
        words = [w for run in runs for w in ([f"{names[run[0]]} to {names[run[-1]]}"] if len(run) > 2 else [names[n] for n in run])]
        said.append(" and ".join(filter(None, [", ".join(words[:-1]), words[-1]])))
    return said


def tables(used, paths):
    out = {}
    lines = ["| Part | Hole and pin |", "| --- | --- |"]
    for part, (_, _, pins) in PARTS.items():
        cells = [f"**{h}** {label}{'' if net else ' (no wire)'}" for h, (label, net) in pins.items()]
        lines.append(f"| {VALUES.get(part, part)} | {', '.join(cells)} |")
    out["holes"] = lines
    lines = ["| Column | For | " + " | ".join(f"Row {r}: {label}" for r, (label, _) in BUS.items()) + " |", "| --- " * 6 + "|"]
    lines += [f"| {c} | {WORDS[name]} | " + " | ".join(f"**{c}{r}**" for r in BUS) + " |" for c, name in SENSORS.items()]
    out["sensors"] = lines
    for step in STEPS:
        lines = ["| Link | Holes, in order | Carries |", "| --- | --- | --- |"]
        lines += [f"| {letter(n)} | {', '.join(run.split())} | {NETS[used[run.split()[0]][2]][0]} |" for n, (run, s) in enumerate(LINKS) if s == step]
        out[f"links-{step}"] = lines
        lines = ["| Wire | From | To | Colour | Cut to about | Carries |", "| ---: | --- | --- | --- | --- | --- |"]
        for n, ((a, b, s), path) in enumerate(zip(WIRES, paths), 1):
            if s == step:
                name, colour = NETS[used[a][2]][:2]
                lines.append(f"| {n} | {a} | {b} | {colour} | {length(path)} mm | {name} |")
        out[f"wires-{step}"] = lines
    lines = ["| Holes | If they're joined |", "| --- | --- |"]
    lines += [f"| {run.replace(' ', ', ').replace('-', ' and ')} | {harm} |" for run, harm in BRIDGES]
    out["bridges"] = lines
    lines = ["| From | To |", "| --- | --- |"]
    for net in NETS:
        first, *rest = [h for h, (_, _, n) in used.items() if n == net]
        places = [h for h in rest if used[h][0] in WORDS]  # One in each sensor's column
        ends = sorted((h for h in rest if h not in places), key=grid)
        if places:
            ends.append(f"{places[0]} to {places[-1]}")
        lines.append(f"| {first} | {', '.join(ends)} |")
    out["beeps"] = lines
    links, wires = for_lights(used)
    out["later"] = ["**Lights later?** Leave out the fuse, the 74AHCT14, the 10 kΩ and 330 Ω resistors, the 100 µF capacitor and the 100 nF one "
                    f"at C11. Skip links {links}, wires {wires}, and their holes in the checks. They all fit later with the XIAO in place."]
    return out


def fill(guide, blocks):
    for name, lines in blocks.items():
        start, end = f"<!-- {name}: from tools/v2_wiring.py -->", f"<!-- /{name} -->"
        if guide.count(start) != 1 or guide.count(end) != 1:
            sys.exit(f"{GUIDE}: expected one pair of {start} and {end}")
        head, rest = guide.split(start)
        guide = head + start + "\n" + "\n".join(lines) + "\n" + end + rest.split(end)[1]
    return guide


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true", help="compare the pictures and the guide without writing")
    args = parser.parse_args()
    used, faults = check()
    if faults:
        sys.exit("\n".join(faults))
    paths = routes(used)
    faults = crossings(used, paths)
    if faults:
        sys.exit("\n".join(faults))
    turned = "Turned over left to right, cable side still down. Column A is now on the RIGHT."
    files = {PICTURES / "front.svg": front(used),
             PICTURES / "back.svg": back(used, paths, tuple(STEPS), "Back: every wire", turned)}
    for step, what in STEPS.items():
        files[PICTURES / f"back-{step}.svg"] = back(used, paths, (step,), f"Back, wiring step {step}: {what}", turned)
    files[GUIDE] = fill(GUIDE.read_text(encoding="utf-8"), tables(used, paths))
    joined = sum(1 for _, _, net in used.values() if net)
    print(f"{joined} wired holes on {len(NETS)} nets, {len(LINKS)} bare links and {len(WIRES)} wires: no shared holes, every net joined.")
    for path, text in files.items():
        if path.exists() and path.read_text(encoding="utf-8") == text:
            continue
        if args.check:
            sys.exit(f"{path.relative_to(ROOT)} is out of date. Run python3 tools/v2_wiring.py")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8", newline="\n")
        print(f"Wrote {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
