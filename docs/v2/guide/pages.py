"""Every page, in order, and what has to be true of their words."""
import re

import facts as f
import versions as V
from kit import PAGES, STAGE, words_of

STAGE.update({1: 'Test the XIAO', 2: 'Print the housing', 3: 'Prepare the board', 4: 'Solder the parts', 5: 'Wire 5 V and ground', 6: 'Wire the signals', 7: 'Check with the meter',
              8: 'Fit the XIAO, first power', 9: 'Add the sensors', 10: 'Add the lights', 11: 'Bench test', 12: 'Fill the base', 13: 'Close it, one-hour test', 14: 'Put it on the wall', 15: 'Set it up on your phone'})

import pages_front                                                           # noqa: E402,F401
import pages_build                                                           # noqa: E402,F401
import pages_end                                                             # noqa: E402,F401


def document():
    """The whole page, its words without pictures, and how many pages there are."""
    first = {}
    for number, page in enumerate(PAGES, 1):
        if page.stage:
            first.setdefault(page.stage, number)
    find = lambda head: next(n for n, p in enumerate(PAGES, 1) if head in p.body)
    before = {'Your route': find('<h1>Your route'), 'Parts': find('<h1>What you need'), 'Tools': find('<h1>Tools'), 'Skills': find('<h1>Safe at the table')}
    extra = {'Boot key and rescue': find('<h2>Rescue'), 'If something is wrong': find('<h1>If something is wrong'), 'Checklist': len(PAGES)}
    stages = ''.join(f'<li><i class="end"></i><span>{name}</span><em>{n}</em></li>' for name, n in before.items())
    stages += ''.join(f'<li><i>{n}</i><span>{name}</span><em>{first[n]}</em></li>' for n, name in STAGE.items())
    stages += ''.join(f'<li><i class="end"></i><span>{name}</span><em>{n}</em></li>' for name, n in extra.items())
    body = [p.html(n, len(PAGES)) for n, p in enumerate(PAGES, 1)]
    body = [one.replace('<!--stages-->', f'<ol class="stages">{stages}</ol>') for one in body]
    body = [one.replace('<!--routes-->', pages_front.routes()) for one in body]
    body = [one.replace('<!--growing-->', pages_end.growing()) for one in body]
    named = {'help': next(n for n, p in enumerate(PAGES, 1) if p.title == 'If something is wrong')}
    named |= {word: n for n, p in enumerate(PAGES, 1) for word, head in (('joint', '<h1>Solder a joint'), ('place', '<h1>Where Clover goes'), ('rescue', '<h2>Rescue'), ('tools', '<h1>Tools'), ('later', '<h1>Add something later'), ('fit', '<h3>To change a size'), ('links', '<h1>Links, filled holes'), ('phone', '<h2>Phone and app')) if head in p.body}
    for word, n in named.items():
        body = [one.replace(f'<!--{word}-->', str(n)) for one in body]
    base = (f.ROOT / 'docs' / 'v2' / 'guide').as_uri()
    html = (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Clover v2 building guide</title><base href="{base}/">'
            '<link rel="stylesheet" href="style.css"></head><body>' + ''.join(body) + '</body></html>')
    return html, [words_of(one) for one in body], len(PAGES)


NOT_HOLES = {'M2', 'A4'}


def faults(words):
    """Whether the pages name only real holes and pins, and leave out no part, wire, link or check."""
    out = []
    text = ' '.join(words)
    for page, one in enumerate(words, 1):
        for name in re.findall(rf'(?<![\w-]){f.HOLES}(?![\w%])', one):
            if name not in f.USED and name not in NOT_HOLES and not re.fullmatch(r'D\d+', name):
                out.append(f'Page {page} names {name}, and nothing sits in that hole.')
    for n, a, b, colour, mm, carries in f.wires():
        line = f'{n} {a} {f.says(a)} {b} {f.says(b)} {colour} {mm} mm {carries}'
        if text.count(line) != 1:
            out.append(f'Wire {n} should be there once: {line}')
    for n, (run, _) in enumerate(f.wiring.LINKS):
        line = f'{f.wiring.letter(n)} {", ".join(run.split())} '
        if text.count(line) != 1:
            out.append(f'Link {f.wiring.letter(n)} should be there once.')
    for p in f.PARTS.values():
        if p.name not in text or f'{p.no} {"as needed" if p.no == f.FOAM else f"{p.qty} ×"}' not in text:
            out.append(f'Part {p.no}, {p.qty} × {p.name}, is missing.')
    for run, _ in f.wiring.BRIDGES:
        for pair in run.split():
            if pair.replace('-', ' and ') not in text:
                out.append(f'The check of {pair} is missing.')
    # What each step takes has to add up to the list
    from kit import TAKEN
    for no, (_, qty) in f.PRINTED.items():
        if TAKEN.get(no) != qty:
            out.append(f'The steps take {TAKEN.get(no, 0)} of part {no}, and the list has {qty}.')
    for p in f.PARTS.values():
        want = f.ALL_SCREWS if p.no == f.M2 else p.qty
        if p.no not in (f.FILAMENT, f.NFC) and TAKEN.get(p.no) != want:
            out.append(f'The steps take {TAKEN.get(p.no, 0)} of part {p.no}, {p.name}, and Clover needs {want}.')
    out += V.faults()
    for one in ('\u2014', '!'):
        if one in re.sub(r'!\w+', '', text):
            out.append(f'The words have a {one!r}.')
    return out
