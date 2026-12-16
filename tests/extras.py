"""Check family extras: what reaches the page, what is refused, and that the public build is untouched."""
from pathlib import Path
from tempfile import TemporaryDirectory
import gzip
import json
import re
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
with TemporaryDirectory() as temp:
    project = Path(temp)
    base = project / "NurseryCompanionWeb"
    shutil.copytree(root / base.name, base)
    public = (base / "Dashboard.h").read_bytes()
    profile = project / "profile.json"
    profile.write_text((root / "profile.example.json").read_text(encoding="utf-8"), encoding="utf-8")
    art = project / "art.svg"
    art.write_text('<circle r="40" fill="url(#honey)"/><use href="#blossom" transform="scale(.3)"/>', encoding="utf-8")
    extras = {
        "birth": {"title": "The night you came", "story": "It was snowing.\nWe sang to you.",
                  "facts": [["Weight", "7 lb 4 oz"], ["Time", "3:12 AM"]]},
        "words": {"nursing": ["[[child]]'s \"moon\" \\ together."], "first": ["Our @ story"],
                  "garden": ["The garden hums."]},
        "dates": [{"date": "06-14", "title": "Our anniversary"}, {"date": "2020-02-02", "title": "Moving day"}],
        "lullaby": [["E5", 1], ["rest", .5], ["F#4", 2]],
        "art": "art.svg",
    }
    path = project / "extras.json"
    path.write_text(json.dumps(extras), encoding="utf-8")
    command = [sys.executable, str(base / "generate_dashboard_gzip.py"), "--profile", str(profile), "--extras", str(path)]
    subprocess.run(command, check=True, capture_output=True)
    packed = (project / "build" / base.name / "DashboardGzip.h").read_text().split("PROGMEM = {")[1]
    page = gzip.decompress(bytes(int(n, 16) for n in re.findall(r"0x([0-9a-f]{2})", packed))).decode()
    data = json.loads(re.search(r"const extras = (\{.*?\});\n", page)[1])
    assert data["birth"]["facts"] == [["Weight", "7 lb 4 oz"], ["Time", "3:12 AM"]]
    assert data["words"]["nursing"] == ["Baby's \"moon\" \\ together."]
    assert data["lullaby"] == [["E5", 1], ["rest", .5], ["F#4", 2]] and len(data["dates"]) == 2
    assert '<g id="dedication-art"><circle r="40" fill="url(#honey)"/>' in page and "#ffedcb" not in page
    assert (base / "Dashboard.h").read_bytes() == public
    assert "const extras = {};" in public.decode()

    # Each of these must be refused.
    refused = [
        {"extra": 1},
        {"birth": {"title": "", "story": "", "facts": []}},
        {"words": {"songs": ["la"]}},
        {"words": {"first": ["One | two"]}},
        {"words": {"nursing": ["<b>bold</b>"]}},
        {"words": {"nursing": ["[[dedication]]"]}},
        {"dates": [{"date": "13-01", "title": "Never"}]},
        {"lullaby": [["H2", 1]]},
        {"lullaby": [["C4", 9]]},
    ]
    for drawing in ('<script>alert(1)</script>', '<circle onload="alert(1)" r="2"/>',
                    '<use href="https://example.com/a.svg#x"/>', '<rect fill="url(https://example.com)"/>',
                    '<foreignObject/>', '<circle'):
        art.write_text(drawing, encoding="utf-8")
        refused.append({"art": "art.svg"})
        path.write_text(json.dumps(refused.pop()), encoding="utf-8")
        assert subprocess.run(command, capture_output=True).returncode != 0, drawing
    for bad in refused:
        path.write_text(json.dumps(bad), encoding="utf-8")
        assert subprocess.run(command, capture_output=True).returncode != 0, bad
    print("Family extras: birth story, words, dates, lullaby, art, escaping and validation passed.")
