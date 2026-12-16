"""Smoke-test customization without writing to the working build folder."""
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
    sample = json.loads((root / "profile.example.json").read_text(encoding="utf-8"))
    sample.update(child="Renée O'Neil", author1="Gran", author2="Papa", nursing="both",
                  sender="Nana", signature="It's you & me",
                  dedication="For you & me <always>", closing="Love you!")
    profile = project / "profile.json"
    profile.write_text(json.dumps(sample), encoding="utf-8")
    command = [sys.executable, str(base / "generate_dashboard_gzip.py"), "--profile", str(profile)]
    subprocess.run(command, check=True)
    custom = project / "build" / base.name
    packed = (custom / "DashboardGzip.h").read_text().split("PROGMEM = {")[1]
    page = gzip.decompress(bytes(int(n, 16) for n in re.findall(r"0x([0-9a-f]{2})", packed))).decode()
    assert "Renée O&#x27;Neil" in page and r"Renée O\u0027Neil" in page
    assert "For you &amp; me &lt;always&gt;" in page and "|| 'Nana'" in page
    assert "Gran and Papa" in page and "Love you!" in page
    names = (custom / "DashboardGzip.h").read_text(encoding="utf-8").split("\n")[4]
    assert names == 'constexpr const char* caregiverNames[] = {"", "Gran", "Papa"};'
    assert (base / "Dashboard.h").read_bytes() == public
    assert not re.search(r"\[\[[a-z_]+\]\]", page)
    assert "const nursingAuthor = Number('0');" in page
    sample["nursing"] = "Dad"
    profile.write_text(json.dumps(sample), encoding="utf-8")
    assert subprocess.run(command, capture_output=True).returncode != 0
    sample["nursing"] = "author2"
    sample["child"] = "<invalid>"
    profile.write_text(json.dumps(sample), encoding="utf-8")
    assert subprocess.run(command, capture_output=True).returncode != 0
    print("Family profile isolation, escaping, nursing author and validation passed.")
