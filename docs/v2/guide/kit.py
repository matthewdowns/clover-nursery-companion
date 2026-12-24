"""The pieces a page is made of: steps, boxes, tables and pictures."""
from html import escape
import re

import facts as f
import things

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
        skip = f'<span class="skip">{self.skip}</span>' if self.skip else ''
        anchor = f' id="{self.mark}"' if self.mark else ''
        return (f'<section class="page"{anchor}><header>{tag}<span>{name}</span>{skip}</header><div class="body {self.kind}">{self.body}</div>'
                f'<footer><span>Clover v2 building guide</span><span>{number}</span></footer></section>')


def no(number):
    return f'<span class="no">{number}</span>'


def need(*items):
    """The box in the corner: which parts, and how many."""
    cells = []
    for one in items:
        number, count = one if isinstance(one, tuple) else (one, 1)
        cells.append(f'<div>{things.icon(number, 19, 13)}{no(number)} {count if isinstance(count, str) else f"{count} ×"}</div>')
    return f'<div class="need">{"".join(cells)}</div>'


def pic(*drawings):
    return '<div class="pic">' + ''.join(d if isinstance(d, str) else d.svg() for d in drawings) + '</div>'


def step(number, do, *drawings, parts=(), more='', after=''):
    """One action: a number, a few words, the parts it takes, and the picture."""
    more = f'<p>{more}</p>' if more else ''
    return (f'<div class="step"><div class="top"><div class="n">{number}</div><div class="do"><p>{do}</p>{more}</div>{need(*parts) if parts else ""}</div>'
            f'{pic(*drawings) if drawings else ""}{after}</div>')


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
        out.append((TICK, f'<span class="id">{n + 1}</span>', hole(a), hole(b), f'{swatch(colour)}{colour}', f'{mm} mm', carries))
    return rows(('', 'Wire', 'From', 'To', 'Color', 'Cut to', 'Carries'), out, 'wires')


def link_lines(numbers):
    out = []
    for n in numbers:
        run = f.wiring.LINKS[n][0].split()
        out.append((TICK, f'<span class="id link">{f.wiring.letter(n)}</span>', '<span class="hole">' + ', '.join(run) + '</span>', ', '.join(dict.fromkeys(f.says(h) for h in run)), f.wiring.NETS[f.USED[run[0]][2]][0]))
    return rows(('', 'Link', 'Joins these holes, in this order', 'Which belong to', 'Carries'), out, 'wires')


def words_of(html):
    """The words of a page, without its pictures."""
    html = re.sub(r'<svg.*?</svg>|<img[^>]*>', ' ', html, flags=re.S)
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', html)).strip()
