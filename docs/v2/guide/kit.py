"""The pieces a page is made of: steps, boxes, tables and pictures."""
from html import escape
import re

import facts as f
import things
import versions as V

PAGES = []
STAGE = {}                    # number: name, in order


class Page:
    def __init__(self, body, stage=None, title='', mark='', skip='', kind=''):
        self.body, self.stage, self.title, self.mark, self.skip, self.kind = body, stage, title, mark, skip, kind
        PAGES.append(self)

    def html(self, number, last):
        if self.kind == 'cover':
            return f'<section class="page cover">{self.body}</section>'
        tag = f'<i>{self.stage}</i>' if self.stage else ''
        name = STAGE.get(self.stage, self.title)
        words = self.skip or (V.NEED[V.STAGE_NEED[self.stage]][1] if self.stage else '')
        skip = f'<span class="skip">{words}</span>' if words else ''
        anchor = f' id="{self.mark}"' if self.mark else ''
        return (f'<section class="page"{anchor}><header>{tag}<span>{name}</span>{skip}</header><div class="body {self.kind}">{self.body}</div>'
                f'<footer><span>Clover v2 building guide</span><span>{number}</span></footer></section>')


def no(number):
    return f'<span class="no">{number}</span>'


TAKEN = {}                    # how many of each part the steps take


def tag(words):
    return f' <span class="tag">{words}</span>' if words else ''


LAMPS = tag('flowers')


def box(*items, count_them=False):
    """The box in the corner: which parts, and how many."""
    cells = []
    for one in items if count_them else ():
        number, count = one if isinstance(one, tuple) else (one, 1)
        TAKEN[number] = max(TAKEN.get(number, 0), 1) if isinstance(count, str) else TAKEN.get(number, 0) + count
    for one in items:
        number, count = one if isinstance(one, tuple) else (one, 1)
        cells.append(f'<div>{things.icon(number, 19, 13)}{no(number)} {count if isinstance(count, str) else f"{count} ×"}</div>')
    return f'<div class="need">{"".join(cells)}</div>'


def pic(*drawings):
    return '<div class="pic">' + ''.join(d if isinstance(d, str) else d.svg() for d in drawings) + '</div>'


def step(number, do, *drawings, parts=(), more='', after='', again=(), need='', wires=(), links=()):
    """One action: a number, a few words, the parts it takes, and the picture. `need` says what it's for: see versions.py."""
    V.STEPS.append(V.Step(number, need, tuple(one if isinstance(one, tuple) else (one, 1) for one in parts), tuple(wires), tuple(links)))
    do += tag(V.NEED[need][1])
    more = f'<p>{more}</p>' if more else ''
    return (f'<div class="step"><div class="top"><div class="n">{number}</div><div class="do"><p>{do}</p>{more}</div>{box(*parts, count_them=True) if parts else box(*again) if again else ""}</div>'
            f'{pic(*drawings) if drawings else ""}{after}</div>')


def start(stage, words, tools=()):
    """The head of a stage: its number and name, what it does, and the tools for it."""
    icons = ''.join(f'<div>{things.icon(t, 14, 11)}<span>{things.TOOLS[t][1]}</span></div>' for t in tools)
    words += ' Open a terminal in the project’s folder, as in 1.4.' if stage > 1 and 'laptop' in tools else ''
    return f'<div class="start"><i>{stage}</i><div><h1>{STAGE[stage]}</h1><p>{words}</p></div></div>' + (f'<div class="tools-strip"><b>Tools</b>{icons}</div>' if tools else '')


def typed(*lines, sees=False):
    return f'<pre{" class=sees" if sees else ""}>' + '\n'.join(lines) + '</pre>'


def window(title, *lines, dark=False):
    """A drawing of a terminal's window. What the reader types stands between { and }."""
    text = '\n'.join(escape(one, quote=False) for one in lines).replace('{', '<span class="you">').replace('}', '</span>')
    bar = f'<span>{title}</span><b>–<u></u>×</b>' if dark else f'<i></i><i></i><i></i><span>{title}</span>'
    return f'<div class="window{" dark" if dark else ""}"><div class="bar">{bar}</div><div class="in">{text}</div></div>'


def shots(*pictures):
    """Pictures of the phone, from build/guide/shots: (file, words)."""
    out = []
    for name, words in pictures:
        path = f.ROOT / 'build' / 'guide' / 'shots' / f'{name}.jpg'
        out.append(f'<figure><img src="{path.as_uri()}" alt=""><figcaption>{words}</figcaption></figure>')
    return f'<div class="shots">{"".join(out)}</div>'


def ticks(*lines):
    return '<ul class="ticks">' + ''.join(f'<li><span class="tick"></span><span>{one}</span></li>' for one in lines) + '</ul>'


def check(*lines, wrong='', title='Check before you go on'):
    tail = f'<p><b>If not:</b> {wrong}</p>' if wrong else ''
    return f'<div class="check"><h3>{title}</h3>{ticks(*lines)}{tail}</div>'


def warn(title, *lines):
    return f'<div class="warn"><h3>{title}</h3>' + ''.join(f'<p>{one}</p>' for one in lines) + '</div>'


def unproven(*lines):
    return '<div class="open"><h3>Only a real build can show this</h3>' + ''.join(f'<p>{one}</p>' for one in lines) + '</div>'


def info(*lines):
    return '<div class="info">' + ''.join(f'<p>{one}</p>' for one in lines) + '</div>'


def rows(head, lines, kind='', numbers=()):
    cell = lambda tag, i, x: f'<{tag}{" class=num" if i in numbers else ""}>{x}</{tag}>'
    top = '<tr>' + ''.join(cell('th', i, x) for i, x in enumerate(head)) + '</tr>' if head else ''
    return f'<table class="{kind}">{top}' + ''.join('<tr>' + ''.join(cell('td', i, x) for i, x in enumerate(r)) + '</tr>' for r in lines) + '</table>'


COLOUR = {'Orange': '#d9660a', 'Black': '#111', 'White': '#fff', 'Blue': '#1d5fbf', '-': '#d9dcd8'}


def swatch(colour):
    return f'<span class="swatch" style="background:{COLOUR[colour]}"></span>'


def hole(name):
    return f'<span class="hole">{name}</span><span class="say">{f.says(name)}</span>'


TICK = '<span class="tick"></span>'


def wire_lines(numbers):
    """One line for each insulated wire."""
    every = f.wires()
    out = []
    for n in numbers:
        _, a, b, colour, mm, carries = every[n]
        out.append((TICK, f'<span class="id">{n + 1}</span>', hole(a), hole(b), f'{swatch(colour)}{colour}', f'{mm} mm', carries + (LAMPS if n in V.LAMP_WIRES else '')))
    return rows(('', 'Wire', 'From', 'To', 'Color', 'Cut to', 'Carries'), out, 'wires')


def link_lines(numbers):
    out = []
    for n in numbers:
        run = f.wiring.LINKS[n][0].split()
        out.append((TICK, f'<span class="id link">{f.wiring.letter(n)}</span>', '<span class="hole">' + ', '.join(run) + '</span>' + (LAMPS if n in V.LAMP_LINKS else ''), ', '.join(dict.fromkeys(f.says(h) for h in run)), f.wiring.NETS[f.USED[run[0]][2]][0]))
    return rows(('', 'Link', 'Holes, in order', 'Which belong to', 'Carries'), out, 'wires')


def words_of(html):
    """The words of a page, without its pictures."""
    html = re.sub(r'<svg.*?</svg>|<img[^>]*>', ' ', html, flags=re.S)
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', html)).strip()


def tick():
    return TICK


def md(text):
    """A cell of the sources' markdown as HTML, in this guide's spelling. Commands stay as they are."""
    text = '`'.join(re.sub('olour', 'olor', one) if i % 2 == 0 else one for i, one in enumerate(text.split('`')))
    text = escape(text.replace('ormal firmware', 'ormal program'), quote=False)
    text = re.sub(r'\[([^]]*)\]\((http[^)]*)\)', r'<a href="\2">\1</a>', text)
    text = re.sub(r'\[([^]]*)\]\([^)]*\)', r'\1', text)
    text = re.sub(r'\*\*([^*]+)\*\*', r'<b>\1</b>', text)
    text = re.sub(r'\*([^*]+)\*', r'<i>\1</i>', text)
    return re.sub(r'`([^`]+)`', r'<code>\1</code>', text)
