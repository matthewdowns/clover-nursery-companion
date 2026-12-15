"""Check family themes: hue shifts, exact colours, validation and the brand palette list."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "NurseryCompanionWeb"))
from dashboard_theme import COLOR, parse, to_oklch  # noqa: E402

generator = root / "NurseryCompanionWeb" / "generate_dashboard_gzip.py"
palette = json.loads((root / "NurseryCompanionWeb/dashboard/palette.json").read_text(encoding="utf-8"))
brand = {parse(c) for c in palette["colors"]}


def page_of(header):
    return header.read_text(encoding="utf-8").split('R"HTML(', 1)[1].rsplit(')HTML"', 1)[0]


def colors(page):
    return [parse(t) for t in COLOR.findall(page)]


stock = page_of(root / "NurseryCompanionWeb" / "Dashboard.h")
assert brand <= set(colors(stock)), "palette.json lists colours the dashboard no longer uses"
assert abs(to_oklch(parse("#5c337c"))[2] - 307.8) < .1  # sanity check of the OKLCH maths

with TemporaryDirectory() as temp:
    temp = Path(temp)

    def build(theme):
        path = temp / "theme.json"
        path.write_text(json.dumps(theme), encoding="utf-8")
        out = temp / "out" / "NurseryCompanionWeb"
        result = subprocess.run([sys.executable, str(generator), "--theme", str(path), "--output", str(out)],
                                capture_output=True, text=True)
        return result, out / "Dashboard.h"

    result, header = build({"hue": 20})
    assert result.returncode == 0, result.stderr
    shifted = page_of(header)
    before, after = colors(stock), colors(shifted)
    assert len(before) == len(after)
    assert not brand & set(after), "a brand colour survived the hue shift"
    for old, new in zip(before, after):
        if old in brand:
            moved = (to_oklch(new)[2] - to_oklch(old)[2] - (20 - palette["hue"])) % 360
            assert to_oklch(old)[1] < .04 or min(moved, 360 - moved) < 3, (old, new)
            assert abs(to_oklch(old)[0] - to_oklch(new)[0]) < .01, "lightness changed"
        else:
            assert old == new, "an illustration colour changed"
    assert COLOR.sub("", shifted) == COLOR.sub("", stock), "the theme changed more than colours"

    first = palette["colors"][0]
    result, header = build({"colors": {first: "#123456"}})
    assert result.returncode == 0, result.stderr
    exact = colors(page_of(header))
    assert parse(first) not in exact and (0x12, 0x34, 0x56) in exact
    assert f"leaves {len(brand) - 1} brand colours unchanged" in result.stderr
    result, _ = build({"hue": 20})
    assert "Warning" not in result.stderr

    for bad in [{"hue": 400}, {"hue": True}, {"tint": 1}, {}, {"colors": {first: "red"}},
                {"colors": {"#ffffff": "#000000"}}, {"colors": []}]:
        assert build(bad)[0].returncode != 0, bad
print("Theme hue shifts, exact colours, validation and palette list passed.")
