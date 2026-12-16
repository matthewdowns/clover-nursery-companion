"""Generate the embedded dashboard and its matching gzip representation."""

from argparse import ArgumentParser
from gzip import compress, decompress
from hashlib import sha256
from zlib import error as zlib_error
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory


import unicodedata
import json
import re
from html import escape
from shutil import copyfile, which

from dashboard_extras import load_extras
from dashboard_icon import write_header as write_icon
from dashboard_theme import apply_theme, load_theme

LIMITS = dict(child=24, author1=20, author2=20, sender=24, signature=60,
              envelope=22, dedication=300, closing=60)
# Who breastfeeds. The other author's feed form leaves the choice out. The page gets 0 for both.
NURSING = {"author1": "1", "author2": "2", "both": "0"}


def personalize(html, path):
    profile = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(profile, dict) or set(profile) != {*LIMITS, "nursing"}:
        raise SystemExit("Use the fields in profile.example.json.")
    if profile["nursing"] not in NURSING:
        raise SystemExit("Set nursing to author1, author2 or both.")
    profile["nursing"] = NURSING[profile["nursing"]]
    for key, limit in LIMITS.items():
        value = profile[key]
        if not isinstance(value, str) or not 1 <= len(value.strip()) <= limit:
            raise SystemExit(f"Enter 1 to {limit} characters for {key}.")
        value = profile[key] = value.strip()
        if key in ("child", "author1", "author2", "sender"):
            if not all(c.isalnum() or c in " ’'.-" or unicodedata.category(c).startswith("M") for c in value):
                raise SystemExit(f"Use letters, spaces, digits, periods, apostrophes or hyphens in {key}.")
    profile["title_size"] = str(min(56, max(24, 610 // (len(profile["child"])+7))))
    # Replace once, in the correct HTML or JavaScript context. Names also appear
    # inside offline book markup and are restricted to plain name characters.
    def substitute(match):
        key = match[1]
        value = profile[key]
        if key in ("envelope", "dedication", "closing"):
            return escape(value)
        if key == "signature":
            return json.dumps(value, ensure_ascii=True)[1:-1].replace("'", r"\u0027").replace("<", r"\u003c")
        if match.start() > html.rindex("<script>"):
            return value.replace("'", r"\u0027")
        return escape(value)
    return re.sub(r"\[\[(" + "|".join(profile) + r")\]\]", substitute, html), profile


# The rabbit and flowers in front of the dedication's rising moon. A family's art replaces them.
DEDICATION_ART = re.compile(r'<g id="dedication-art">.*</g>$', re.M)
ART_POINT = '<g id="dedication-art"><!-- art --></g>'


def build_dashboard(folder, tailwind, target, profile, theme=None, extras=None):
    assets = folder / "dashboard"
    html = (assets / "index.html").read_text(encoding="utf-8")
    for script in ("garden", "stories", "lights", "book", "keepsakes"):
        marker = f"/* {script.upper()}_JS */"
        if html.count(marker) != 1:
            raise SystemExit(f"Expected one {marker} insertion point.")
        html = html.replace(marker, (assets / f"{script}.js").read_text(encoding="utf-8"))
    marker = "/* DASHBOARD_CSS */"
    if html.count(marker) != 1:
        raise SystemExit("The dashboard needs one CSS insertion point.")

    if tailwind:
        with TemporaryDirectory() as temp:
            output = Path(temp) / "dashboard.css"
            run([tailwind, "-i", str(assets / "dashboard.css"), "-o", str(output), "--minify"],
                check=True, cwd=assets)
            css = output.read_text(encoding="utf-8").strip()
    else:
        # A family build can reuse the shipped, compiled stylesheet without Node or Tailwind.
        css = (folder / "Dashboard.h").read_text(encoding="utf-8").split("<style>", 1)[1].split("</style>", 1)[0]
    words, art = load_extras(extras) if extras else ("{}", "")
    if html.count("/* EXTRAS_JSON */{}") != 1 or len(DEDICATION_ART.findall(html)) != 1:
        raise SystemExit("Expected one extras and one dedication art insertion point.")
    if art:
        html = DEDICATION_ART.sub(ART_POINT, html)
    # Family words may name the child and the authors, so they are personalized with the page.
    page, names = personalize(html.replace(marker, css).replace("/* EXTRAS_JSON */{}", words), profile)
    if theme:
        palette = json.loads((assets / "palette.json").read_text(encoding="utf-8"))
        page = apply_theme(page, load_theme(theme, palette))
    if art:
        # Added after the theme so the family's artwork keeps its own colours.
        page = page.replace(ART_POINT, f'<g id="dedication-art">{art}</g>')
    if ')HTML"' in page:
        raise SystemExit("The dashboard includes its own C++ raw string terminator.")

    header = ('#pragma once\n\n'
              '// Generated from dashboard/index.html and dashboard/dashboard.css. Not compiled into the firmware.\n'
              'constexpr char dashboardHtml[] PROGMEM = R"HTML(' + page.rstrip() + ')HTML";\n')
    (target / "Dashboard.h").write_text(header, encoding="utf-8", newline="\n")
    return names["author1"], names["author2"]


def existing_gzip(header, page):
    if not header.is_file():
        return None
    data = header.read_text(encoding="utf-8").partition("PROGMEM = {")[2]
    packed = bytes(int(n, 16) for n in re.findall(r"0x([0-9a-f]{2})", data))
    try:
        return packed if decompress(packed) == page else None
    except (OSError, EOFError, zlib_error):
        return None


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--tailwind", metavar="PATH",
                        help="compile dashboard sources using the Tailwind CSS CLI")
    parser.add_argument("--profile", type=Path, help="build a private sketch with a family JSON profile")
    parser.add_argument("--theme", type=Path, help="recolour a private sketch with a family JSON theme")
    parser.add_argument("--extras", type=Path, help="add a family's birth story, words, dates, lullaby and art")
    parser.add_argument("--output", type=Path, metavar="FOLDER",
                        help="private sketch folder (default: build/NurseryCompanionWeb)")
    args = parser.parse_args()
    folder = Path(__file__).resolve().parent
    target = folder
    if args.profile or args.theme or args.extras or args.output:
        target = (args.output or folder.parent / "build" / folder.name).resolve()
        if target == folder or target.name != folder.name:
            raise SystemExit(f"Use a separate output folder named {folder.name}.")
        target.mkdir(parents=True, exist_ok=True)
        for src in folder.iterdir():
            if src.suffix in (".ino", ".h") and src.name not in ("Dashboard.h", "DashboardGzip.h", "DashboardIcon.h", "LocalWifi.h"):
                copyfile(src, target / src.name)
    cli = None
    if args.tailwind:
        # which() also finds npm's tailwindcss.cmd shim on Windows.
        executable = Path(args.tailwind)
        cli = str(executable.resolve()) if executable.is_file() else which(args.tailwind)
        if not cli:
            raise SystemExit(f"Tailwind CLI not found: {args.tailwind}")
    authors = build_dashboard(folder, cli, target, args.profile or folder.parent / "profile.example.json", args.theme,
                              args.extras)
    folder = target
    print("Arduino sketch:", target / (target.name + ".ino"))
    source = (folder / "Dashboard.h").read_text(encoding="utf-8")
    _, opening, content = source.partition('R"HTML(')
    html, closing, _ = content.rpartition(')HTML";')
    if not opening or not closing:
        raise SystemExit("Dashboard.h is missing its HTML raw string.")

    page = html.encode("utf-8")
    output = folder / "DashboardGzip.h"
    # zlib builds differ between platforms and Python releases, so equal pages can compress
    # to different bytes. Keep the committed stream when it still expands to this page.
    packed = existing_gzip(output, page) or compress(page, compresslevel=9, mtime=0)
    lines = [
        "#pragma once",
        "",
        "// Generated by generate_dashboard_gzip.py from Dashboard.h, the readable page. The board",
        "// stores only this compressed copy.",
        # Name characters are limited, so they need no C escaping. The care export labels entries with them.
        f'constexpr const char* caregiverNames[] = {{"", "{authors[0]}", "{authors[1]}"}};',
        "// Phones keep the page and ask whether it changed. Each different page has a different tag.",
        f'constexpr char dashboardTag[] = "\\"{sha256(page).hexdigest()[:16]}\\"";',
        "const uint8_t dashboardGzip[] PROGMEM = {",
    ]
    for start in range(0, len(packed), 16):
        lines.append("  " + ", ".join(f"0x{byte:02x}" for byte in packed[start:start + 16]) + ",")
    lines.extend(["};", ""])
    output.write_text("\n".join(lines), encoding="utf-8", newline="\n")
    icon = write_icon(folder / "DashboardIcon.h", html)
    print(f"Dashboard HTML: {len(page):,} bytes. Gzip: {len(packed):,} bytes. Home-screen icon: {icon:,} bytes.")


if __name__ == "__main__":
    main()
