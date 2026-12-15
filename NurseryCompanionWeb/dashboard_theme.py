"""Recolour the dashboard's brand colours for a family theme.

The default palette lives in dashboard/theme.json: the hue of the brand colour and every
brand colour the dashboard uses. A family theme.json can shift them all to a new hue,
replace individual colours exactly, or both:

    {"hue": 300}
    {"colors": {"#3d6a4c": "#5c337c"}}

Hue shifts happen in OKLCH, which keeps perceived lightness and therefore text contrast.
Colours outside the brand list, such as illustration details, keep their values.
"""
import json
import re
import sys
from pathlib import Path

COLOR = re.compile(r"#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b"
                   r"|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*[\d.]+%?\s*)?\)")
HEX = re.compile(r"#[0-9a-fA-F]{6}")


def parse(token):
    """Return the (r, g, b) bytes of a colour token."""
    if token.startswith("#"):
        digits = token[1:]
        if len(digits) == 3:
            digits = "".join(c * 2 for c in digits)
        return tuple(int(digits[i:i + 2], 16) for i in (0, 2, 4))
    return tuple(int(n) for n in re.findall(r"\d+", token)[:3])


def format_like(token, rgb):
    """Write rgb in the notation of token, keeping any alpha."""
    if token.startswith("#"):
        digits = token[1:]
        alpha = digits[6:] if len(digits) == 8 else ""
        return "#" + "".join(f"{v:02x}" for v in rgb) + alpha
    inner = token[token.index("(") + 1:-1].split(",")
    values = [str(v) for v in rgb] + [part.strip() for part in inner[3:]]
    return f"{token[:token.index('(')]}({','.join(values)})"


def _linear(c):
    c /= 255
    return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4


def _gamma(c):
    c = 12.92 * c if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055
    return c * 255


def to_oklch(rgb):
    r, g, b = (_linear(v) for v in rgb)
    l = (.4122214708 * r + .5363325363 * g + .0514459929 * b) ** (1 / 3)
    m = (.2119034982 * r + .6806995451 * g + .1073969566 * b) ** (1 / 3)
    s = (.0883024619 * r + .2817188376 * g + .6299787005 * b) ** (1 / 3)
    L = .2104542553 * l + .7936177850 * m - .0040720468 * s
    a = 1.9779984951 * l - 2.4285922050 * m + .4505937099 * s
    b2 = .0259040371 * l + .7827717662 * m - .8086757660 * s
    from math import atan2, degrees, hypot
    return L, hypot(a, b2), degrees(atan2(b2, a)) % 360


def _from_oklch(L, C, H):
    from math import cos, radians, sin
    a, b = C * cos(radians(H)), C * sin(radians(H))
    l = (L + .3963377774 * a + .2158037573 * b) ** 3
    m = (L - .1055613458 * a - .0638541728 * b) ** 3
    s = (L - .0894841775 * a - 1.2914855480 * b) ** 3
    return (4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
            -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
            -.0041960863 * l - .7034186147 * m + 1.7076147010 * s)


def from_oklch(L, C, H):
    """Convert to sRGB bytes, reducing chroma until the colour fits the gamut."""
    low, high = 0.0, C
    for _ in range(24):
        if all(-1e-6 <= v <= 1 + 1e-6 for v in _from_oklch(L, high, H)):
            break
        mid = (low + high) / 2
        if all(-1e-6 <= v <= 1 + 1e-6 for v in _from_oklch(L, mid, H)):
            low = mid
        else:
            high = mid
        if high - low < 1e-5:
            high = low
    return tuple(max(0, min(255, round(_gamma(min(max(v, 0), 1))))) for v in _from_oklch(L, high, H))


def shift(rgb, degrees):
    L, C, H = to_oklch(rgb)
    return from_oklch(L, C, (H + degrees) % 360)


def load_theme(path, palette):
    """Validate a family theme and return {brand rgb: new rgb}."""
    try:
        theme = json.loads(Path(path).read_text(encoding="utf-8-sig"))
    except (OSError, ValueError) as error:
        raise SystemExit(f"Cannot read theme {path}: {error}")
    if not isinstance(theme, dict) or not theme or set(theme) - {"hue", "colors"}:
        raise SystemExit('A theme may only contain "hue" and "colors".')
    brand = {parse(c) for c in palette["colors"]}
    mapping = {}
    if "hue" in theme:
        hue = theme["hue"]
        if not isinstance(hue, (int, float)) or isinstance(hue, bool) or not 0 <= hue < 360:
            raise SystemExit('Set "hue" to a number from 0 to 359.')
        mapping = {rgb: shift(rgb, hue - palette["hue"]) for rgb in brand}
    colors = theme.get("colors", {})
    if not isinstance(colors, dict):
        raise SystemExit('"colors" maps brand colours to new #rrggbb colours.')
    for old, new in colors.items():
        if not HEX.fullmatch(old) or not isinstance(new, str) or not HEX.fullmatch(new):
            raise SystemExit(f"Use #rrggbb colours in the theme: {old}")
        if parse(old) not in brand:
            raise SystemExit(f"{old} is not a brand colour. See dashboard/theme.json.")
        mapping[parse(old)] = parse(new)
    missing = sorted(brand - set(mapping))
    if missing:
        listed = " ".join("#%02x%02x%02x" % rgb for rgb in missing)
        print(f"Warning: the theme leaves {len(missing)} brand colours unchanged: {listed}", file=sys.stderr)
    return mapping


def apply_theme(page, mapping):
    """Replace every brand colour token in the page, keeping notation and alpha."""
    def swap(match):
        token = match[0]
        rgb = parse(token)
        if rgb not in mapping:
            return token
        if len(token) == 4 and token.startswith("#"):
            token = "#" + "".join(c * 2 for c in token[1:])
        return format_like(token, mapping[rgb])
    return COLOR.sub(swap, page)


def palette_colors(page):
    """Every distinct rgb used by colour tokens in the page."""
    return {parse(m) for m in COLOR.findall(page)}
