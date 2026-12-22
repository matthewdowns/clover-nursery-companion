#!/usr/bin/env python3
"""Draw the v2 perfboard pictures and check the wiring guide, all from the tables below.

PARTS says which hole each pin uses and its net. WIRES joins them. Every picture, and the
tables in docs/v2/wiring.md, come from those two lists, so they can't disagree.

Run it with no arguments to check everything, then rewrite the pictures and the guide's tables.
Run it with --check to compare without writing. It stops if two nets share a hole, a net isn't
fully joined, or a wire joins two nets."""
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
BOARD_X, BOARD_Y, BOARD_W, BOARD_H = -24.92, 46.0, 60.0, 40.0
A1_X, A1_Y = 5.87, 3.49
SCREWS = [(x, y) for x in (2.4, 57.6) for y in (2.4, 37.6)]

# Net: (name in the guide, wire colour, drawn colour, kind)
NETS = {
    "VBUS": ("5 V from the jack", "Orange", "#d9660a", "5v"),
    "V_FUSED": ("5 V after the fuse", "Orange", "#d9660a", "5v"),
    "5V_SW": ("Switched 5 V", "Orange", "#d9660a", "5v"),
    "XIAO_5V": ("XIAO 5 V", "Orange", "#d9660a", "5v"),
    "GND": ("Ground", "Black", "#111111", "gnd"),
    "3V3": ("3.3 V", "White", "#b0126f", "3v3"),
    "SDA": ("SDA", "Blue", "#1d5fbf", "signal"),
    "SCL": ("SCL", "Gray", "#6b6b6b", "signal"),
    "DATA_IN": ("Light data, 3.3 V", "Green", "#0c7a43", "signal"),
    "DATA_MID": ("Inside the buffer", "Green", "#0c7a43", "signal"),
    "DATA_5V": ("Light data, 5 V", "Green", "#0c7a43", "signal"),
    "LIGHT_DATA": ("Light data, to the lights", "Green", "#0c7a43", "signal"),
    "SENSE": ("Supply sense", "Green", "#0c7a43", "signal"),
    "BUTTON": ("Button", "Green", "#0c7a43", "signal"),
    "LED_R": ("Status red, after its resistor", "-", "#0c7a43", "signal"),
    "LED_G": ("Status green, after its resistor", "-", "#0c7a43", "signal"),
    "LED_B": ("Status blue, after its resistor", "-", "#0c7a43", "signal"),
    "RED": ("XIAO D8, red", "-", "#0c7a43", "signal"),
    "GREEN": ("XIAO D9, green", "-", "#0c7a43", "signal"),
    "BLUE": ("XIAO D10, blue", "-", "#0c7a43", "signal"),
}

# Name: (side, (x0, x1, y0, y1) in mm, fill, {hole: (pin label, net)}). An empty net is a pin left alone.
PARTS = {
    "USB-C jack": ("front", (-10.2, 10.2, 45.5, 59.7), "#dfe5e8", {
        "E4": ("GND", "GND"), "F4": ("VBUS", "VBUS"), "G4": ("SBU2", ""), "H4": ("CC1", ""),
        "I4": ("D-", ""), "J4": ("D+", ""), "K4": ("SBU1", ""), "L4": ("CC2", "")}),
    "Fuse": ("front", (-8.7, 5.3, 60.28, 69.18), "#f7ecc0", {
        "K8": ("either leg", "VBUS"), "K6": ("either leg", "V_FUSED")}),
    "Switch": ("back", (10.16, 25.4, 45.68, 60.92), "#f6e3c8", {
        "M5": ("VIN", "V_FUSED"), "M4": ("VIN", "V_FUSED"), "M3": ("GND", "GND"),
        "R5": ("VOUT", "5V_SW"), "R4": ("VOUT", "5V_SW"), "R3": ("GND", "GND")}),
    "Diode board": ("front", (24.14, 31.74, 50.76, 63.46), "#f6e3c8", {
        "S2": ("IN", "5V_SW"), "S6": ("OUT", "XIAO_5V"), "T2": ("GND", "GND"), "T6": ("GND", "GND")}),
    "XIAO": ("front", (8.55, 29.55, 65.99, 83.79), "#dcebe0", {
        "S8": ("5V", "XIAO_5V"), "R8": ("GND", "GND"), "Q8": ("3V3", "3V3"), "P8": ("D10", "BLUE"),
        "O8": ("D9", "GREEN"), "N8": ("D8", "RED"), "M8": ("D7", "DATA_IN"),
        "S14": ("D0", "SENSE"), "R14": ("D1", "BUTTON"), "Q14": ("D2", ""), "P14": ("D3", ""),
        "O14": ("D4", "SDA"), "N14": ("D5", "SCL"), "M14": ("D6", "")}),
    "Status light": ("front", (13.61, 19.41, 46.6, 55.6), "#f8dfe1", {
        "N6": ("red", "LED_R"), "O6": ("longest leg", "GND"), "P6": ("green", "LED_G"), "Q6": ("blue", "LED_B")}),
    "Button": ("front", (-16.97, -10.97, 47.0, 51.3), "#e6e6e6", {
        "B2": ("either leg", "BUTTON"), "D2": ("other leg", "GND")}),
    "47 uF": ("front", (-20.28, -15.28, 54.4, 65.6), "#e9e6f3", {
        "A8": ("long leg, +", "5V_SW"), "B8": ("striped side, -", "GND")}),
    "SA5.0A": ("front", (-11.42, -3.82, 70.55, 74.15), "#ece7da", {
        "H10": ("banded end", "5V_SW"), "C10": ("plain end", "GND")}),
    "100k": ("front", (-12.33, -10.53, 65.6, 68.9), "#ece7da", {
        "D9": ("either leg", "5V_SW"), "D7": ("either leg", "SENSE")}),
    "47k": ("front", (-14.87, -13.07, 65.6, 68.9), "#ece7da", {
        "C7": ("either leg", "SENSE"), "C9": ("either leg", "GND")}),
    "74AHCT14": ("front", (-13.57, 5.95, 75.5, 81.9), "#e3e0f0", {
        "J14": ("1", "GND"), "I14": ("2", ""), "H14": ("3", "GND"), "G14": ("4", ""), "F14": ("5", "GND"),
        "E14": ("6", ""), "D14": ("7", "GND"), "D11": ("8", ""), "E11": ("9", "GND"), "F11": ("10", "DATA_5V"),
        "G11": ("11", "DATA_MID"), "H11": ("12", "DATA_MID"), "I11": ("13", "DATA_IN"), "J11": ("14", "5V_SW")}),
    "10k": ("front", (2.1, 5.5, 71.45, 73.25), "#ece7da", {
        "I10": ("either leg", "DATA_IN"), "K10": ("either leg", "GND")}),
    "330": ("front", (-17.41, -15.61, 73.2, 76.6), "#ece7da", {
        "B10": ("either leg", "DATA_5V"), "B12": ("either leg", "LIGHT_DATA")}),
    "Sensor lead": ("lead", None, "", {
        "A9": ("black", "GND"), "B9": ("red", "3V3"), "A10": ("blue", "SDA"), "A11": ("yellow", "SCL")}),
    "Light lead": ("lead", None, "", {
        "A12": ("yellow", "LIGHT_DATA"), "A13": ("black", "GND"), "A14": ("red", "5V_SW")}),
}
# Small parts soldered on the back, onto joints that are already there: name, {hole: net}, step
TACKED = [
    ("470", {"N8": "RED", "N6": "LED_R"}, 3),
    ("100", {"O8": "GREEN", "P6": "LED_G"}, 3),
    ("100", {"P8": "BLUE", "Q6": "LED_B"}, 3),
    ("100 nF", {"J11": "5V_SW", "K10": "GND"}, 2),
    ("100 nF", {"C7": "SENSE", "C9": "GND"}, 2),
]
# Wires on the back, in the order they are soldered: from, to, step. The numbers are their places in this list.
WIRES = [
    ("M5", "M4", 1), ("M5", "K6", 1), ("M3", "E4", 1), ("M3", "K10", 1),
    ("R5", "R4", 1), ("R5", "J11", 1), ("R4", "S2", 1), ("R3", "T2", 1),
    ("F4", "K8", 2), ("J11", "H10", 2), ("H10", "D9", 2), ("D9", "A8", 2), ("H10", "A14", 2),
    ("T2", "T6", 2), ("E4", "D2", 2), ("E4", "B8", 2), ("B8", "A9", 2), ("B8", "C9", 2), ("C9", "C10", 2),
    ("C10", "E11", 2), ("E11", "D14", 2), ("D14", "F14", 2), ("F14", "H14", 2), ("H14", "J14", 2), ("D14", "A13", 2),
    ("I11", "I10", 2), ("H11", "G11", 2), ("F11", "B10", 2), ("B12", "A12", 2), ("D7", "C7", 2),
    ("S6", "S8", 3), ("K10", "R8", 3), ("R8", "O6", 3), ("R8", "T6", 3), ("Q8", "B9", 3), ("M8", "I11", 3),
    ("S14", "D7", 3), ("R14", "B2", 3), ("O14", "A10", 3), ("N14", "A11", 3),
]
STEPS = {1: "the switch's wires", 2: "power, ground and light data", 3: "the XIAO's wires"}
# Neighbouring holes where a solder bridge does harm, and what it would join.
BRIDGES = [
    ("E4", "F4", "Shorts the wall supply"), ("M3", "M4", "Shorts the wall supply, after the fuse"),
    ("R3", "R4", "Shorts switched 5 V"), ("S2", "T2", "Shorts switched 5 V"),
    ("S6", "T6", "Shorts the XIAO's 5 V"),
    ("A8", "A9", "Shorts switched 5 V"), ("A8", "B8", "Shorts switched 5 V"),
    ("C9", "D9", "Shorts switched 5 V"), ("A13", "A14", "Shorts switched 5 V"),
    ("B9", "B10", "Puts 5 V data on the 3.3 V line"),
    ("H10", "I10", "Puts 5 V on XIAO pin D7"), ("I11", "J11", "Puts 5 V on XIAO pin D7"),
    ("B8", "B9", "Shorts 3.3 V"), ("B9", "C9", "Shorts 3.3 V"), ("A9", "B9", "Shorts 3.3 V"),
    ("Q8", "R8", "Shorts 3.3 V"), ("R8", "S8", "Shorts the XIAO's 5 V"),
]


# ------------------------------------------------------------------ checks
def grid(hole):
    """Column 0 to 19 and row 1 to 14."""
    return COLS.index(hole[0]), int(hole[1:])


def holes():
    """Every used hole, as {hole: (part, pin label, net)}, and the faults found on the way."""
    used, faults = {}, []
    for part, (_, _, _, pins) in PARTS.items():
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
    for n, (a, b, _) in enumerate(WIRES, 1):
        missing = [h for h in (a, b) if h not in parent]
        if missing:
            faults.append(f"Wire {n}, {a} to {b}: {missing[0]} is empty or is a pin to leave alone")
            continue
        if used[a][2] != used[b][2]:
            faults.append(f"Wire {n} joins two nets: {a} is {used[a][2]} and {b} is {used[b][2]}")
            continue
        if find(a) == find(b):
            faults.append(f"Wire {n}, {a} to {b}, isn't needed: they are joined already")
        parent[find(a)] = find(b)
        for h in (a, b):
            ends[h] = ends.get(h, 0) + 1
    for name, pins, _ in TACKED:
        for hole, net in pins.items():
            if hole not in used or used[hole][2] != net:
                faults.append(f"{name} on the back: {hole} isn't on {net}")
            ends[hole] = ends.get(hole, 0) + 1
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
    for a, b, _ in BRIDGES:
        (ax, ay), (bx, by) = grid(a), grid(b)
        if abs(ax - bx) + abs(ay - by) != 1:
            faults.append(f"{a} and {b} aren't neighbours")
        elif a not in used or b not in used or used[a][2] == used[b][2]:
            faults.append(f"{a} and {b} don't need a bridge check")
    listed = {frozenset(pair[:2]) for pair in BRIDGES}
    for a in parent:
        for b in parent:
            (ax, ay), (bx, by) = grid(a), grid(b)
            if a < b and abs(ax - bx) + abs(ay - by) == 1 and used[a][2] != used[b][2]:
                kinds = {NETS[used[h][2]][3] for h in (a, b)}
                if kinds in ({"5v", "gnd"}, {"5v", "3v3"}, {"3v3", "gnd"}) and frozenset((a, b)) not in listed:
                    faults.append(f"{a} and {b} are neighbouring supplies and aren't in BRIDGES")
    return used, faults


# ------------------------------------------------------------------ wire routes, for the back pictures
FINE = 5  # Routing steps for each hole-to-hole gap
POST = 3.6 / PITCH  # The base's screw posts are 5.6 mm across; leave room for them and half a wire


def to_grid(x, y):
    """Housing millimetres to columns and rows."""
    return (x - BOARD_X - A1_X) / PITCH, (y - BOARD_Y - A1_Y) / PITCH + 1


def routes(used):
    """A path for each wire that passes no other used hole and never runs along another wire."""
    taken = {(grid(h)[0] * FINE, grid(h)[1] * FINE) for h in used}
    x0, x1, y0, y1 = PARTS["Switch"][1]
    (sx0, sy0), (sx1, sy1) = to_grid(x0, y0), to_grid(x1, y1)
    posts = [to_grid(BOARD_X + x, BOARD_Y + y) for x, y in SCREWS]
    bodies = []
    for _, pins, _ in TACKED:
        (ax, ay), (bx, by) = [grid(h) for h in pins]
        bodies.append(((ax + bx) / 2, (ay + by) / 2, abs(ax - bx) * 0.2 + 0.4, abs(ay - by) * 0.35 + 0.2))
    crossing = {}  # node: the one axis another wire runs through it on, or "bend"

    def cost(node):
        x, y = node[0] / FINE, node[1] / FINE
        if sx0 + 0.6 < x < sx1 - 0.6 and y < sy1:
            return None  # Under the switch board
        if not -1.6 <= x <= 20.6 or not 0.2 <= y <= ROWS + 0.8:
            return None
        extra = 0.0
        if sx0 - 0.3 < x < sx1 + 0.3 and y < sy1 + 0.35:
            extra += 6.0  # Tight against the edge of the switch board
        if any((x - px) ** 2 + (y - py) ** 2 < POST ** 2 for px, py in posts):
            return None
        if any(abs(x - bx) < w and abs(y - by) < h for bx, by, w, h in bodies):
            extra += 4.0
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
                extra = 0.0 if near_end else cost(to)
                if extra is None:
                    continue
                total = here + 1 + extra + (4 if axis and turn != axis else 0) + (5 if to in crossing else 0)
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
            crossing[node] = "bend" if path[k + 1][1] != axis or node in crossing else axis
        found[i] = [(x / FINE, y / FINE) for (x, y), _ in path]
    return [found[i] for i in range(len(WIRES))]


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
    p.box(PARTS["Switch"][1], "#fff", dashed=True, opacity=0)
    for name, (side, rect, fill, _) in PARTS.items():
        if side == "front":
            p.box(rect, fill, opacity=0.9)
    p.box((29.55, 31.05, 70.4, 79.4), "#c3ccd0")
    p.box((-4.5, 4.5, 45.2, 52.5), "#c3ccd0")
    # The banded end of the SA5.0A, the capacitor's stripe and the chip's notch
    p.box((-5.2, -4.4, 70.55, 74.15), "#333")
    p.box((-16.3, -15.28, 54.4, 65.6), "#555")
    x, y = p.mm(5.95, 78.7)
    p.add(f'<path d="M{x:.1f} {y - 15:.1f} a15 15 0 0 0 0 30 z" fill="#fff" stroke="{INK}" stroke-width="2"/>')
    # Leads that run from a small part to its holes
    for name in ("100k", "47k", "10k", "330", "SA5.0A", "Fuse", "47 uF", "Status light", "Button"):
        rect = PARTS[name][1]
        for hole in PARTS[name][3]:
            c, r = grid(hole)
            hx, hy = BOARD_X + A1_X + PITCH * c, BOARD_Y + A1_Y + PITCH * (r - 1)
            ex, ey = min(max(hx, rect[0]), rect[1]), min(max(hy, rect[2]), rect[3])
            p.line([p.mm(ex, ey), p.mm(hx, hy)], "#777", 4)
    for hole, (_, _, net) in used.items():
        p.pad(hole, net)

    def name(x, y, words, size=19, turn=0, bold=True):
        px, py = p.mm(x, y)
        p.text(px, py, words, size, bold=bold, turn=turn, halo=True)

    name(0, 53.6, "USB-C jack")
    name(0, 48.2, "cable goes in here", 16, bold=False)
    name(-1.7, 64.2, "Fuse MF-R110")
    name(19.5, 74.6, "XIAO ESP32-C5")
    name(30.3, 74.9, "USB", 15, turn=-90)
    name(-3.8, 78.2, "74AHCT14")
    name(8.0, 78.2, "notch", 15, bold=False)
    name(-8.3, 71.9, "SA5.0A", 15)
    name(-4.8, 69.75, "band", 15, bold=False)
    name(3.8, 71.9, "10k", 15)
    name(-10.9, 67.2, "100k", 15, turn=-90)
    name(-13.5, 67.2, "47k", 15, turn=-90)
    name(-16.0, 74.9, "330", 15, turn=-90)
    name(-18.0, 60.0, "47 uF", turn=-90)
    name(-13.97, 48.7, "Button", 18)
    name(16.5, 51.9, "Status", 17)
    name(16.5, 49.9, "light", 17)
    name(28.0, 57.6, "Diode", 17)
    name(28.0, 55.8, "board", 17)
    name(21.9, 48.4, "Switch", 16)
    name(21.9, 46.7, "on back", 15, bold=False)
    # Pin names, inside or beside each part
    for hole, (part, label, net) in used.items():
        c, r = grid(hole)
        hx, hy = p.at(c, r)
        if part == "XIAO":
            p.text(hx, hy + (34 if r == 14 else -24), label, 16, bold=bool(net), colour=INK if net else "#777")
        elif part == "74AHCT14":
            p.text(hx, hy + (34 if r == 14 else -24), label, 15, colour=INK if net else "#777")
        elif part == "Diode board":
            p.text(hx, hy + (-24 if r == 2 else 34), label, 15, bold=True)
        elif part == "USB-C jack" and net:
            p.text(hx, hy + 33, "5 V" if net == "VBUS" else label, 15, bold=True)
        elif part == "Status light":
            p.text(hx, hy - 22, {"longest leg": "long"}.get(label, label), 14, halo=True)
        elif part == "47 uF":
            p.text(hx, hy - 20, "+" if "+" in label else "-", 22, bold=True, halo=True)
        elif part in ("Sensor lead", "Light lead") and c == 0:
            p.text(hx - 22, hy + 5, {"GND": "GND", "SDA": "SDA", "SCL": "SCL", "LIGHT_DATA": "data", "5V_SW": "5 V"}[net],
                   15, bold=True, anchor="end", halo=True)
    p.key(PAD_KEY)
    return p.done()


STYLE = {"5v": (8, ""), "gnd": (5, ""), "3v3": (6, "3 4"), "signal": (5, "13 5")}


def back(used, paths, steps, title, subtitle):
    """The back, mirrored. Wires in `steps` are drawn in full, with their numbers."""
    p = Picture(title, subtitle, True, "Wires on the back of the perfboard, seen from the back, so column A is on the right.")
    p.board()
    whole = len(steps) == len(STEPS)
    fitted = whole or max(steps) > 1
    p.box(PARTS["Switch"][1], "#f6e3c8", dashed=not fitted, opacity=0.75 if fitted else 0.25)
    shown = [i for i, w in enumerate(WIRES) if w[2] in steps]
    touched = {h for i in shown for h in WIRES[i][:2]}
    parts = [t for t in TACKED if t[2] in steps]
    touched |= {h for _, pins, _ in parts for h in pins}
    pixels = [[p.at(*point) for point in path] for path in paths]
    for i in shown:
        width, dash = STYLE[NETS[used[WIRES[i][0]][2]][3]]
        p.line(pixels[i], NETS[used[WIRES[i][0]][2]][2], width, dash, halo=6)
    for name, pins, _ in parts:
        (ax, ay), (bx, by) = [p.at(*grid(h)) for h in pins]
        p.line([(ax, ay), (bx, by)], "#555", 4, halo=4)
        px, py = ax + (bx - ax) * 0.24, ay + (by - ay) * 0.24
        qx, qy = ax + (bx - ax) * 0.76, ay + (by - ay) * 0.76
        p.line([(px, py), (qx, qy)], INK, 24)
        p.line([(px, py), (qx, qy)], "#ece7da", 20)
    for hole, (_, _, net) in used.items():
        p.pad(hole, net, faint=hole not in touched)
    pads = [p.at(*grid(h)) for h in used]
    placed = []
    for name, pins, _ in parts:
        (ax, ay), (bx, by) = [p.at(*grid(h)) for h in pins]
        x, y = (ax + bx) / 2, (ay + by) / 2
        turn = -90 if ax == bx else 0
        p.text(x + (5 if turn else 0), y + (0 if turn else 5), name, 14, bold=True, turn=turn, halo=True)
        placed.append((x, y))
    # Each number goes where its wire has the most room around it.
    for i in sorted(shown, key=lambda i: len(paths[i])):
        spots = pixels[i][1:-1]
        if len(paths[i]) <= 1.2 * FINE:  # A link between neighbours: beside it, not on top
            (ax, ay), (bx, by) = pixels[i][0], pixels[i][-1]
            mx, my = (ax + bx) / 2, (ay + by) / 2
            spots = [(mx + s * 24, my) if ax == bx else (mx, my + s * 24) for s in (1, -1)]

        def room(spot):
            others = [min(abs(spot[0] - x) + abs(spot[1] - y) for x, y in pixels[k]) for k in shown if k != i]
            gap = min([((spot[0] - x) ** 2 + (spot[1] - y) ** 2) ** 0.5 for x, y in pads + placed + placed] + [99])
            return min(gap, 46) * 2 + min(min(others + [99]), 30)

        x, y = max(spots, key=room)
        placed.append((x, y))
        colour = NETS[used[WIRES[i][0]][2]][2]
        p.add(f'<rect x="{x - 14:.1f}" y="{y - 11:.1f}" width="28" height="22" rx="6" fill="#fff" stroke="{colour}" stroke-width="2.5"/>')
        p.text(x, y + 6, str(i + 1), 17, bold=True)
    x, y = p.mm(17.8, 47.6)
    p.text(x, y, "Switch" if fitted else "Switch goes here later", 18, bold=True, halo=True)
    lines = {"5v": ("#d9660a", "5 V"), "gnd": ("#111", "ground"), "3v3": ("#b0126f", "3.3 V"), "signal": ("#0c7a43", "signal")}
    kinds = [k for k in lines if any(NETS[used[WIRES[i][0]][2]][3] == k for i in shown)]
    p.key([(("line", lines[k][0], *STYLE[k]), lines[k][1]) for k in kinds]
          + ([(("none",), "Box with a value: small part on the back")] if parts else []) + [(("none",), "Number: see the wire list")])
    return p.done()


# ------------------------------------------------------------------ the guide's tables
def length(path):
    """A cutting length in mm: the drawn route, plus 15 mm to strip and place, rounded up to 5."""
    return int(-(-((len(path) - 1) / FINE * PITCH + 15) // 5) * 5)


def tables(used, paths):
    out = {}
    lines = ["| Part | Hole and pin |", "| --- | --- |"]
    for part, (side, _, _, pins) in PARTS.items():
        if side != "lead":
            cells = [f"**{h}** {label}{'' if net else ' (no wire)'}" for h, (label, net) in pins.items()]
            lines.append(f"| {part.replace('uF', 'µF')}{', on the back' if side == 'back' else ''} | {', '.join(cells)} |")
    out["holes"] = lines
    lines = ["| Lead | Hole | Lead colour | Carries |", "| --- | --- | --- | --- |"]
    for part, (side, _, _, pins) in PARTS.items():
        if side == "lead":
            lines += [f"| {part} | **{h}** | {label.capitalize()} | {NETS[net][0]} |" for h, (label, net) in pins.items()]
    out["leads"] = lines
    for step in STEPS:
        lines = ["| Wire | From | To | Colour | Cut to about | Carries |", "| ---: | --- | --- | --- | --- | --- |"]
        for n, ((a, b, s), path) in enumerate(zip(WIRES, paths), 1):
            if s == step:
                name, colour = NETS[used[a][2]][:2]
                cut = "bare link" if len(path) - 1 <= FINE else f"{length(path)} mm"
                lines.append(f"| {n} | {a} | {b} | {'-' if cut == 'bare link' else colour} | {cut} | {name} |")
        out[f"wires-{step}"] = lines
    lines = ["| Part | From | To |", "| --- | --- | --- |"]
    for name, pins, _ in TACKED:
        a, b = pins
        lines.append(f"| {name.replace('uF', 'µF')}{'' if 'F' in name else ' Ω'} | {a} | {b} |")
    out["back-parts"] = lines
    lines = ["| Holes | A bridge here |", "| --- | --- |"]
    lines += [f"| {a} and {b} | {harm} |" for a, b, harm in BRIDGES]
    out["bridges"] = lines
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
    turned = "Turned over left to right, cable side still down. Column A is now on the RIGHT."
    files = {PICTURES / "front.svg": front(used),
             PICTURES / "back.svg": back(used, paths, tuple(STEPS), "Back: every wire", turned)}
    for step, what in STEPS.items():
        files[PICTURES / f"back-{step}.svg"] = back(used, paths, (step,), f"Back, wiring step {step}: {what}", turned)
    files[GUIDE] = fill(GUIDE.read_text(encoding="utf-8"), tables(used, paths))
    joined = sum(1 for _, _, net in used.values() if net)
    print(f"{joined} wired holes on {len(NETS)} nets, {len(WIRES)} wires: no shared holes, every net joined.")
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
