"""Draw the home-screen icon and write the app manifest in the page's own colours.

Standard library only. The flower comes from the dashboard's i-flower symbol: its outline is
flattened to a polygon and filled with scanline coverage, then saved as an RGB PNG.
"""
import json
import re
import struct
import zlib

from dashboard_theme import parse

SIZE = 512
# The i-flower symbol in its 24-unit box. Keep in step with <symbol id="i-flower"> in index.html.
FLOWER = "M12 10.4c-4.4-6.3 4.4-7.5 2.2-1 6.2-3.5 8.5 4 1.6 4-1.3 6.4-8.6 3.4-5.6-.6-6.6 1.4-6.1-6.6 1.8-2.4Z"
CENTER = (13, 12, 1.5)
GOLD = (255, 216, 143)
NUMBER = re.compile(r"-?(?:\d+\.?\d*|\.\d+)")


def outline(path=FLOWER, steps=24):
    """Return the path as one closed polygon of (x, y) points."""
    numbers = [float(n) for n in NUMBER.findall(path)]
    x, y = numbers[0], numbers[1]
    points = [(x, y)]
    for i in range(2, len(numbers), 6):
        c1x, c1y, c2x, c2y, ex, ey = (numbers[i + k] + (x if k % 2 == 0 else y) for k in range(6))
        for step in range(1, steps + 1):
            t = step / steps
            u = 1 - t
            points.append((u * u * u * x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * ex,
                           u * u * u * y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * ey))
        x, y = ex, ey
    return points


def coverage(polygon, size, rows=4):
    """Return per-pixel coverage of a polygon with the nonzero rule, sampling each pixel row `rows` times."""
    grid = [[0.0] * size for _ in range(size)]
    edges = list(zip(polygon, polygon[1:] + polygon[:1]))
    for py in range(size):
        line = grid[py]
        for sub in range(rows):
            y = py + (sub + .5) / rows
            crossings = []
            for (x0, y0), (x1, y1) in edges:
                if (y0 <= y) != (y1 <= y):
                    crossings.append((x0 + (y - y0) * (x1 - x0) / (y1 - y0), 1 if y1 > y0 else -1))
            crossings.sort()
            winding = 0
            for (start, direction), (end, _) in zip(crossings, crossings[1:] + [(0, 0)]):
                winding += direction
                if winding:
                    add_span(line, max(0.0, start), min(float(size), end), 1 / rows)
    return grid


def add_span(line, start, end, weight):
    if end <= start:
        return
    first, last = int(start), int(end)
    if first == last:
        line[first] += (end - start) * weight
        return
    line[first] += (first + 1 - start) * weight
    for x in range(first + 1, min(last, len(line))):
        line[x] += weight
    if last < len(line):
        line[last] += (end - last) * weight


def mix(a, b, amount):
    return tuple(round(p + (q - p) * amount) for p, q in zip(a, b))


def draw(background, petal, size=SIZE):
    """Return raw RGB rows of the icon: the flower centred on a softly shaded square."""
    flower = outline()
    xs, ys = [p[0] for p in flower], [p[1] for p in flower]
    scale = size * .58 / max(max(xs) - min(xs), max(ys) - min(ys))
    dx = size / 2 - (min(xs) + max(xs)) / 2 * scale
    dy = size / 2 - (min(ys) + max(ys)) / 2 * scale
    petals = coverage([(x * scale + dx, y * scale + dy) for x, y in flower], size)
    cx, cy, r = CENTER[0] * scale + dx, CENTER[1] * scale + dy, CENTER[2] * scale
    top, bottom = mix(background, (255, 255, 255), .14), mix(background, (0, 0, 0), .12)
    rows = []
    for y in range(size):
        shade = mix(top, bottom, y / (size - 1))
        row = bytearray()
        for x in range(size):
            colour = mix(shade, petal, min(1.0, petals[y][x]))
            if abs(x + .5 - cx) < r + 1 and abs(y + .5 - cy) < r + 1:
                inside = sum((x + (i + .5) / 4 - cx) ** 2 + (y + (j + .5) / 4 - cy) ** 2 <= r * r
                             for i in range(4) for j in range(4))
                colour = mix(colour, GOLD, inside / 16)
            row += bytes(colour)
        rows.append(bytes(row))
    return rows


def filtered(rows):
    """Apply PNG's Sub filter to each row, which suits the flat horizontal shading."""
    data = bytearray()
    for row in rows:
        data.append(1)
        data += bytes((row[i] - (row[i - 3] if i >= 3 else 0)) & 255 for i in range(len(row)))
    return bytes(data)


def chunk(kind, body):
    return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))


def png(raw, size=SIZE, previous=None):
    """Return the PNG bytes. Reuse an earlier file that holds the same pixels, since zlib builds differ."""
    if previous and unpacked(previous) == raw:
        return previous
    header = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(raw, 9)) +
            chunk(b"IEND", b""))


def unpacked(data):
    """Return the filtered pixel data of a PNG written by png(), or None."""
    try:
        position, idat = 8, b""
        while position < len(data):
            length, kind = struct.unpack(">I4s", data[position:position + 8])
            if kind == b"IDAT":
                idat += data[position + 8:position + 8 + length]
            position += 12 + length
        return zlib.decompress(idat)
    except (struct.error, zlib.error):
        return None


def colour(page, name):
    match = re.search(r"--" + name + r":(#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?)\b", page)
    if not match:
        raise SystemExit(f"The page's --{name} colour is needed for the home-screen icon.")
    return parse(match[1])


def manifest(page):
    background = "#%02x%02x%02x" % colour(page, "bg")
    return json.dumps({
        "name": "Clover Nursery Companion", "short_name": "Clover", "start_url": "/", "scope": "/",
        "display": "standalone", "background_color": background, "theme_color": background,
        "icons": [{"src": "/icon.png", "sizes": f"{SIZE}x{SIZE}", "type": "image/png", "purpose": purpose}
                  for purpose in ("any", "maskable")],
    }, separators=(",", ":"))


def write_header(path, page):
    """Write DashboardIcon.h with the manifest and icon for this page's colours."""
    previous = None
    if path.is_file():
        data = path.read_text(encoding="utf-8").partition("appIcon[] PROGMEM = {")[2]
        previous = bytes(int(n, 16) for n in re.findall(r"0x([0-9a-f]{2})", data)) or None
    raw = filtered(draw(colour(page, "button"), colour(page, "on-button")))
    icon = png(raw, previous=previous)
    lines = [
        "#pragma once",
        "",
        "// Generated by generate_dashboard_gzip.py: the home-screen app's manifest and icon, in the page's colours.",
        f'constexpr char appManifest[] PROGMEM = R"JSON({manifest(page)})JSON";',
        "const uint8_t appIcon[] PROGMEM = {",
    ]
    for start in range(0, len(icon), 16):
        lines.append("  " + ", ".join(f"0x{byte:02x}" for byte in icon[start:start + 16]) + ",")
    lines.extend(["};", ""])
    path.write_text("\n".join(lines), encoding="utf-8", newline="\n")
    return len(icon)
