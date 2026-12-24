#!/usr/bin/env python3
"""Make docs/v2/Clover-building-guide.pdf, or check that it still says what its sources say.

    python docs/v2/guide/guide.py            draw everything and print the PDF
    python docs/v2/guide/guide.py --check    compare without drawing. It stops with an error if anything differs.

Drawing takes the packages in hardware/v2/requirements.txt, `npm ci` in app/ and Chromium (npx playwright-core install chromium).
Checking takes the packages only.

    lines.py    line drawings from 3D models      boards.py   the perfboard, from tools/v2_wiring.py
    models.py   the parts                         things.py   pictures for the lists of parts
    scenes.py   the pictures of the steps         facts.py    what the sources say, and whether they agree
    versions.py who does which step, and counts   pages.py    every page
    print.mjs   the PDF, and whether it all fits
    shots.ts    the pictures of the app, from the real app and the simulated Clover

facts.txt keeps each fact the PDF was made from. The check makes it again from the sources, so a changed pin, price,
quantity or length shows up there as a line that differs."""
import argparse
from difflib import unified_diff
import hashlib
from pathlib import Path
import re
import subprocess
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.stdout.reconfigure(encoding='utf-8')
import facts                                                                 # noqa: E402
import versions                                                              # noqa: E402

ROOT = facts.ROOT
PDF = ROOT / 'docs' / 'v2' / 'Clover-building-guide.pdf'
KEPT = HERE / 'facts.txt'
OUT = ROOT / 'build' / 'guide'


def written(words):
    pdf = hashlib.sha256(PDF.read_bytes()).hexdigest()
    return '\n'.join(['# Made by docs/v2/guide/guide.py. What the building guide was made from.', f'pdf {pdf}', f'words {words}', *facts.lines(), *versions.lines()]) + '\n'


def main():
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument('--check', action='store_true', help='compare without drawing')
    ask.add_argument('--html', action='store_true', help='stop after the page, before the PDF')
    args = ask.parse_args()
    wrong = facts.faults()
    if wrong:
        sys.exit('The sources disagree:\n' + '\n'.join(wrong))
    if args.check:
        import lines
        lines.PLAIN_ONLY = True                      # words without pictures
    import pages
    html, words, count = pages.document()
    wrong = pages.faults(words)
    if wrong:
        sys.exit('The guide and its sources disagree:\n' + '\n'.join(wrong))
    said = hashlib.sha256('\n'.join(words).encode()).hexdigest()
    if args.check:
        now, was = written(said), KEPT.read_text(encoding='utf-8')
        if now != was:
            print('\n'.join(unified_diff(was.split('\n'), now.split('\n'), 'in the PDF', 'in the sources', lineterm='', n=0)))
            sys.exit('The building guide is out of date. Run python docs/v2/guide/guide.py')
        print(f'The building guide has {count} pages and agrees with its sources: {len(facts.lines()) + len(versions.lines())} facts.')
        return
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'guide.html').write_text(html, encoding='utf-8')
    if args.html:
        return
    subprocess.run(['node', HERE / 'print.mjs', OUT / 'guide.html', PDF], check=True)
    KEPT.write_text(written(said), encoding='utf-8', newline='\n')
    print(f'{PDF.relative_to(ROOT)}: {count} pages, {PDF.stat().st_size / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
