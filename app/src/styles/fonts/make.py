#!/usr/bin/env python3
"""Make the fonts of the app and of the install page again from the originals at Google Fonts, cut down to what they need.

    python3 -m venv build/fonts
    build/fonts/bin/pip install fonttools==4.69.1 brotli==1.2.1
    build/fonts/bin/python app/src/styles/fonts/make.py

With these versions the files come out the same to the byte. No font here reserves its name, so a changed
one may keep it.
"""
import io
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

from fontTools.designspaceLib import AxisDescriptor, DesignSpaceDocument, SourceDescriptor
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont
from fontTools.varLib import build
from fontTools.varLib.instancer import instantiateVariableFont

HERE = Path(__file__).parent
INSTALL = HERE.parents[3] / "site/install"
FONTS = "https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/"

# The app speaks English, but a name may have any Latin letter, those of Vietnamese included.
LETTERS = {*range(0x20, 0x7F), *range(0xA0, 0x180), *range(0x1EA0, 0x1EFA), *map(ord, "ƠơƯưȘșȚț‘’“”–—…•−←→€№™₂")}
# Accents by themselves, for letters that no single character has, such as an ọ with an acute.
ACCENTS = {*range(0x300, 0x305), *range(0x306, 0x30D), 0x31B, 0x323, 0x326, 0x327, 0x328}
# These have a file of their own, which a phone only asks for if there's one of them on the page, as in a name. The app's own
# words have none. The same ranges stand in fonts.css.
ACCENTED = {*range(0xC0, 0xD7), *range(0xD8, 0xF7), *range(0xF8, 0x250), *range(0x300, 0x370), *range(0x1E00, 0x1F00)}
FEATURES = ["kern", "mark", "mkmk", "ccmp", "liga", "tnum", "pnum", "lnum"]
NAMES = [0, 1, 2, 4, 5, 6, 13, 14]  # 0, 13 and 14 are the copyright and the licence, which must stay.


def load(path):
    with urlopen(FONTS + quote(path)) as reply:
        return reply.read()


def cut(original, letters, **place):
    """Keep only these letters, and of a variable font only one place on its axes."""
    font = TTFont(io.BytesIO(original), recalcTimestamp=False)
    if place:
        font = instantiateVariableFont(font, place)
    cutter = Subsetter(Options(layout_features=FEATURES, name_IDs=NAMES, hinting=False, notdef_outline=True))
    cutter.populate(unicodes=letters)
    cutter.subset(font)
    return font


# Instrument Serif's 1 has a flat flag, so "11 min" reads like "ll min". This one has the same stem and foot, and a
# flag that slants. There is no other 1 in the font to switch to.
ONE = """M42 0Q27 0 27 11Q27 22 40 23L79 27Q100 29 107.5 37Q115 45 115 66V622Q86 600 41 587Q22 582 19 595Q17 606 33 613
Q105 645 141 716Q151 735 163 735Q179 735 179 713V66Q179 45 186.5 37Q194 29 215 27L248 23Q261 22 261 11Q261 0 246 0Z"""


def redraw(font, name, path, width):
    pen = TTGlyphPen(None)
    parse_path(path, pen)
    glyph = pen.glyph()
    font["glyf"][name] = glyph
    glyph.recalcBounds(font["glyf"])
    font["hmtx"][name] = (width, glyph.xMin)
    return font


def widen(font, name, by):
    """Give a letter more room after it. The W's serif touched the h in "Who", "When" and "What"."""
    width, left = font["hmtx"][name]
    font["hmtx"][name] = (width + by, left)
    return font


def join(axes, corners):
    """Make a variable font from cut ones. The first gives its kerning to all, since it hardly differs."""
    doc = DesignSpaceDocument()
    for tag, low, usual, high, bend in axes:
        doc.addAxis(AxisDescriptor(tag=tag, name=tag, minimum=low, default=usual, maximum=high, map=bend))
    lookups = [font["GPOS"].table.LookupList.Lookup for font, _ in corners]
    for font, place in corners:
        for mine, first in zip(font["GPOS"].table.LookupList.Lookup, lookups[0]):
            if mine.LookupType in (2, 9):  # Kerning. The rest are the places of accents.
                mine.SubTable = first.SubTable
        doc.addSource(SourceDescriptor(font=font, location=place))
    return build(doc)[0]


def save(font, name, folder, parts):
    for number, text in ((1, name), (2, "Regular"), (4, name), (6, name.replace(" ", ""))):
        font["name"].setName(text, number, 3, 1, 0x409)
    whole = io.BytesIO()
    font.save(whole)
    for part, wanted in parts:
        cut_out = cut(whole.getvalue(), set(filter(wanted, font.getBestCmap())))
        path = folder / f"{name.lower().replace(' ', '-')}{part}.woff2"
        cut_out.flavor = "woff2"
        cut_out.save(path)
        print(f"{path.name}: {path.stat().st_size} bytes, {len(cut_out.getBestCmap())} characters")


PLAIN = ("", lambda one: one not in ACCENTED)
OTHERS = ("-accents", lambda one: one in ACCENTED)


def main():
    serif = load("instrumentserif/InstrumentSerif-Regular.ttf")
    save(widen(redraw(cut(serif, LETTERS | ACCENTS), "one", ONE, 276), "W", 28), "Instrument Serif", INSTALL, [PLAIN])

    # Nunito is nearly a straight line between these two weights. The bend puts 600 and 700 where they were.
    nunito = load("nunito/Nunito[wght].ttf")
    save(join([("wght", 500, 500, 800, [(500, 500), (600, 550), (700, 670), (800, 800)])],
              [(cut(nunito, LETTERS | ACCENTS, wght=w), {"wght": w}) for w in (500, 800)]), "Nunito", HERE, [PLAIN, OTHERS])

    for file, folder in (("nunito", HERE), ("instrument-serif", INSTALL)):
        (folder / f"{file}.OFL.txt").write_bytes(load(f"{file.replace('-', '')}/OFL.txt"))


if __name__ == "__main__":
    main()
