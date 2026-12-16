"""Family extras: a birth story, family words in celebrations, family dates, a lullaby and dedication art.

Extras live in a family repository next to profile.json. Everything is optional. See
docs/personalization.md for the format.
"""

import json
import re
from pathlib import Path
from xml.etree import ElementTree

STORY_GROUPS = ("nursing", "milk", "formula", "wet", "dirty", "both", "first", "garden")
NOTE = re.compile(r"^(rest|[A-G][#b]?[3-6])$")
DATE = re.compile(r"^(\d{4}-)?(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$")
ART_TAGS = {"g", "path", "circle", "ellipse", "rect", "use", "polygon", "polyline", "line", "defs",
            "linearGradient", "radialGradient", "stop", "title"}
SVG = "{http://www.w3.org/2000/svg}"


def text(value, name, limit, minimum=1):
    if not isinstance(value, str) or not minimum <= len(value.strip()) <= limit:
        raise SystemExit(f"Extras: enter {minimum} to {limit} characters for {name}.")
    if "<" in value or "\0" in value:
        raise SystemExit(f"Extras: {name} cannot contain < or null characters.")
    if re.search(r"\[\[|\]\]", re.sub(r"\[\[(child|author1|author2)\]\]", "", value)):
        raise SystemExit(f"Extras: {name} can use only [[child]], [[author1]] and [[author2]].")
    return value.strip()


def items(value, name, limit):
    if not isinstance(value, list) or len(value) > limit:
        raise SystemExit(f"Extras: {name} must be a list of up to {limit} items.")
    return value


def load_art(path):
    """Return an SVG fragment for the dedication's rising moon, drawn in its -160 -130 320 260 box."""
    source = path.read_text(encoding="utf-8")
    try:
        root = ElementTree.fromstring(f'<svg xmlns="http://www.w3.org/2000/svg" '
                                      f'xmlns:xlink="http://www.w3.org/1999/xlink">{source}</svg>')
    except ElementTree.ParseError as error:
        raise SystemExit(f"Extras: {path.name} is not valid SVG markup: {error}")
    for node in root.iter():
        if node is root:
            continue
        tag = node.tag.replace(SVG, "")
        if tag not in ART_TAGS:
            raise SystemExit(f"Extras: {path.name} uses <{tag}>. Use simple shapes, paths, groups and gradients.")
        for attribute, value in node.attrib.items():
            name = attribute.split("}")[-1]
            if name.lower().startswith("on") or "javascript:" in value.lower():
                raise SystemExit(f"Extras: {path.name} cannot contain scripts.")
            if name == "href" and not value.startswith("#"):
                raise SystemExit(f"Extras: {path.name} can only link to artwork inside the page.")
            if "url(" in value and not re.fullmatch(r"[^()]*url\(#[\w-]+\)[^()]*", value):
                raise SystemExit(f"Extras: {path.name} can only reference gradients inside the page.")
    return source.strip()


def load_extras(path):
    """Validate an extras file. Returns the JSON for the page and the dedication art, if any."""
    path = Path(path)
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    known = {"birth", "words", "dates", "lullaby", "art"}
    if not isinstance(data, dict) or set(data) - known:
        raise SystemExit(f"Extras: use only {', '.join(sorted(known))}.")
    page = {}
    if "birth" in data:
        birth = data["birth"]
        if not isinstance(birth, dict) or set(birth) - {"title", "story", "facts"}:
            raise SystemExit("Extras: birth has title, story and facts.")
        facts = []
        for fact in items(birth.get("facts", []), "birth facts", 8):
            if not isinstance(fact, list) or len(fact) != 2:
                raise SystemExit("Extras: write each birth fact as [label, value].")
            facts.append([text(fact[0], "a fact label", 24), text(fact[1], "a fact", 40)])
        page["birth"] = {"title": text(birth.get("title", ""), "birth title", 60),
                         "story": text(birth.get("story", ""), "birth story", 1500, 0), "facts": facts}
    if "words" in data:
        words = data["words"]
        if not isinstance(words, dict) or set(words) - set(STORY_GROUPS):
            raise SystemExit(f"Extras: words groups are {', '.join(STORY_GROUPS)}.")
        page["words"] = {group: [text(line, f"a {group} line", 200) for line in items(lines, group, 40)]
                         for group, lines in words.items()}
        if any("|" in line for line in page["words"].get("first", [])):
            raise SystemExit("Extras: first lines cannot contain |.")
    if "dates" in data:
        dates = []
        for entry in items(data["dates"], "dates", 24):
            if not isinstance(entry, dict) or set(entry) != {"date", "title"} or not DATE.match(str(entry["date"])):
                raise SystemExit('Extras: write each date as {"date": "MM-DD" or "YYYY-MM-DD", "title": "..."}.')
            dates.append({"date": entry["date"], "title": text(entry["title"], "a date title", 40)})
        page["dates"] = dates
    if "lullaby" in data:
        notes = items(data["lullaby"], "lullaby", 48)
        for note in notes:
            if (not isinstance(note, list) or len(note) != 2 or not NOTE.match(str(note[0])) or
                    not isinstance(note[1], (int, float)) or isinstance(note[1], bool) or not 0.25 <= note[1] <= 4):
                raise SystemExit('Extras: write lullaby notes as ["E5", 1] with beats from 0.25 to 4, or ["rest", 1].')
        page["lullaby"] = notes
    art = load_art(path.parent / text(data["art"], "art", 120)) if "art" in data else ""
    # Safe inside a script element: no closing tags and no line separators.
    encoded = json.dumps(page, ensure_ascii=True, separators=(",", ":")).replace("<", "\\u003c")
    return encoded, art
