"""Flat drawings that explain how to do something: cut through a joint, a wire's end, the meter, the wall."""
from math import cos, pi, sin

import boards as B
import facts as f
from lines import ACCENT, INK, Drawing

SOLDER, COPPER, FR4, PIN = '#e3e6e3', '#e9b98f', '#eceee6', '#aab2ad'


def sheet(w, h):
    return Drawing(None, w, h, 1, (0, 0))


def curve(d, path, fill='none', colour=INK, width=.4, more=''):
    return d.add(f'<path d="{path}" fill="{fill}" stroke="{colour}" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"{more}/>')


def rect(d, x, y, w, h, fill='#fff', width=.35, r=0.0, colour=INK, more=''):
    return d.add(f'<rect x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" rx="{r}" fill="{fill}" stroke="{colour}" stroke-width="{width}"{more}/>')


def circle(d, x, y, r, fill='#fff', width=.35, colour=INK):
    return d.add(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" fill="{fill}" stroke="{colour}" stroke-width="{width}"/>')


def bad(d, x=4.2, y=4.4, r=3.4):
    """A small cross in the corner, so that the picture stays clear."""
    circle(d, x, y, r, '#fff', .5, ACCENT)
    for a in (-1, 1):
        d.path([(x - 1.6, y - 1.6 * a), (x + 1.6, y + 1.6 * a)], ACCENT, .9)
    return d


def good(d, x=4.2, y=4.4, r=3.4):
    circle(d, x, y, r, '#fff', .5)
    d.path([(x - 1.7, y + .2), (x - .4, y + 1.5), (x + 1.8, y - 1.5)], INK, .9)
    return d


def slab(d, x, y, w, holes, t=5.0):
    """The board cut open, with a metal ring at each hole. y is its upper face, the side you solder on."""
    edges = [x] + [q for h in holes for q in (h - 1.7, h + 1.7)] + [x + w]
    for a, b in zip(edges[::2], edges[1::2]):
        rect(d, a, y, b - a, t, FR4)
    for h in holes:
        for s in (-1, 1):
            rect(d, h + (1.7 if s > 0 else -4.1), y - .6, 2.4, .6, COPPER, .22)
            rect(d, h + (1.7 if s > 0 else -4.1), y + t, 2.4, .6, COPPER, .22)


def pin(d, x, y, up=8.5, down=10):
    rect(d, x - .9, y - up, 1.8, up + down, PIN, .35, .4)


def tip(d, x, y, turn=-38, size=1.0):
    """The iron, with its point at x, y."""
    d.add(f'<g transform="translate({x:.2f} {y:.2f}) rotate({turn}) scale({size})">')
    curve(d, 'M0 0L2.3 -8L2.3 -20L-2.3 -20L-2.3 -8Z', PIN)
    curve(d, 'M3.4 -20L3.4 -23L-3.4 -23L-3.4 -20Z', '#6f7774')
    d.add('</g>')


def cone(d, x, y, high=6.2, wide=3.7):
    curve(d, f'M{x - wide} {y - .6}C{x - 1.6} {y - 1.2} {x - 1.1} {y - high * .6} {x - .9} {y - high}L{x + .9} {y - high}C{x + 1.1} {y - high * .6} {x + 1.6} {y - 1.2} {x + wide} {y - .6}Z', SOLDER)
    rect(d, x - 1.7, y - .55, 3.4, 5, SOLDER, 0)
    rect(d, x - .9, y - high - 2.2, 1.8, high + 8, PIN, .35, .4)


def joint_steps():
    """Three moments: heat, feed, look."""
    out = []
    for k in range(3):
        d = sheet(54, 46)
        slab(d, 5, 24, 44, [27])
        pin(d, 27, 24)
        if k == 0:
            tip(d, 30.6, 23, 34)
            d.note((30, 23), (38, 38), 'the tip touches the ring\nand the leg', 3.2, 'middle')
        if k == 1:
            cone(d, 27, 24, 3.6)
            tip(d, 30.4, 22.4, 34)
            curve(d, 'M3 8C10 10 17 16 24.6 21.4', colour='#fff', width=2.4)
            curve(d, 'M3 8C10 10 17 16 24.6 21.4', colour=INK, width=1.5)
            curve(d, 'M3 8C10 10 17 16 24.6 21.4', colour=SOLDER, width=.9)
            d.arrow((7, 4.6), (16, 9.5), width=1.3)
            d.text(9, 21, 'solder', 3.3)
        if k == 2:
            cone(d, 27, 24)
            d.arrow((38, 14), (46, 4), width=1.3)
            d.text(36, 22, 'iron away', 3.3, anchor='start')
        out.append(d)
    return out


def joints():
    """One good joint and four bad ones: (drawing, is it good, words)."""
    out = []

    def one():
        d = sheet(33, 27)
        slab(d, 1.5, 17, 30, [16.5])
        pin(d, 16.5, 17)
        return d

    d = one()
    cone(d, 16.5, 17)
    out.append((good(d), True, '<b>Good.</b> A small shiny cone. It covers the whole ring and climbs up the leg.'))
    d = one()
    curve(d, 'M17.4 13.4C18.4 14.4 19.4 15.8 19.6 16.4L17.4 16.4Z', SOLDER)
    out.append((bad(d), False, '<b>Too little.</b> The ring still shows. Heat it and add solder.'))
    d = one()
    curve(d, 'M12.6 12.2C12.2 7.4 20.8 7.4 20.4 12.2C20.2 15.2 18.6 15.4 16.5 15.4C14.4 15.4 12.8 15.2 12.6 12.2Z', SOLDER)
    out.append((bad(d), False, '<b>A ball.</b> It sits on the leg and doesn’t touch the ring. Heat both at once.'))
    d = sheet(33, 27)
    slab(d, 1.5, 17, 30, [11.4, 21.6])
    pin(d, 11.4, 17)
    pin(d, 21.6, 17)
    curve(d, 'M7.6 16.4C9 12 10 10.6 11 10.4C14 9.6 19 9.6 22 10.4C23 10.6 24 12 25.4 16.4Z', SOLDER)
    out.append((bad(d), False, '<b>A bridge.</b> Solder joins two legs that don’t belong together. Take it off.'))
    d = one()
    curve(d, 'M12.8 16.4L13.4 13.2L14.4 13.6L14.8 11L15.6 11.6L15.8 10H17.4L17.8 11.8L18.6 11.4L18.8 13.8L19.8 13.4L20.4 16.4Z', '#b9bfba')
    curve(d, 'M15 16L15.6 14L14.9 12.8M18.2 16L17.8 14.4L18.6 13', width=.3)
    out.append((bad(d), False, '<b>Dull or cracked.</b> It moved while it cooled. Heat it again and hold still.'))
    return out


def insulated(d, x0, x1, y, r=1.7, fill='#f2b27c'):
    rect(d, min(x0, x1), y - r, abs(x1 - x0), 2 * r, fill, .35, .3)


def strip_wire():
    d = sheet(84, 34)
    insulated(d, 4, 56, 12, 3)
    for k in range(4):
        rect(d, 56, 9.7 + k * 1.2, 11, 1.1, PIN, .25, .5)
    d.path([(56, 18), (56, 23)], width=.3)
    d.path([(67, 14), (67, 23)], width=.3)
    d.arrow((49, 21), (55.4, 21), width=.9, colour=INK)
    d.arrow((74, 21), (67.6, 21), width=.9, colour=INK)
    d.text(61.5, 29.5, 'about 2 mm bare', 4)
    return d


def tin_wire():
    d = sheet(84, 34)
    insulated(d, 4, 56, 12, 3)
    curve(d, 'M56 9.8H65C67.4 10 67.4 14 65 14.2H56Z', SOLDER)
    tip(d, 62, 14.6, 180 - 18, .72)
    d.note((60, 10.4), (62, 4.4), 'the bare end, coated with solder', 3.6, 'middle')
    return d


def lap_steps():
    """How a wire goes onto a leg that is soldered already: lay it on, heat, done. Then a bare link, and a second wire."""
    out = []
    for k in range(3):
        d = sheet(54, 34)
        slab(d, 5, 22, 44, [20])
        cone(d, 20, 22, 4.4)
        insulated(d, 28.5, 52, 17.8, 1.7)
        if k == 2:
            curve(d, 'M20.6 13.8C24 13.6 27.4 15 28.2 16.4V19.4C26 20.6 22 20.8 20.6 20.6Z', SOLDER)
        rect(d, 20.9, 17.1, 7.6, 1.4, PIN, .3, .5)
        if k == 0:
            d.arrow((44, 8), (31, 13.4), width=1.3)
        if k == 1:
            tip(d, 23.4, 16.8, 20)
        out.append(d.grow(0, 5, 0, 0))
    return out


def filled_hole():
    """A bare link that also fills its holes with solder, and later a wire from the front."""
    a = sheet(60, 34)
    slab(a, 3, 20, 54, [12, 25, 38, 51], 5)
    for x in (12, 25, 38, 51):
        curve(a, f'M{x - 3.8} 19.4C{x - 3} 16.6 {x + 3} 16.6 {x + 3.8} 19.4L{x + 1.7} 20V24.6H{x - 1.7}V20Z', SOLDER)
    rect(a, 9, 16.6, 45, 1.3, PIN, .3, .6)
    a.note((31, 17), (31, 9), 'a bare link, lying flat', 3.5, 'middle')
    a.text(30, 32, 'each hole is full of solder', 3.5)
    b = sheet(60, 46)
    slab(b, 3, 20, 54, [12, 25, 38, 51], 5)
    for x in (12, 25, 38, 51):
        curve(b, f'M{x - 3.8} 19.4C{x - 3} 16.6 {x + 3} 16.6 {x + 3.8} 19.4L{x + 1.7} 20V24.6H{x - 1.7}V20Z', SOLDER)
    rect(b, 9, 16.6, 45, 1.3, PIN, .3, .6)
    tip(b, 25, 16, 14)
    rect(b, 24.3, 22, 1.4, 6.5, PIN, .3, .4)
    rect(b, 23.3, 28.5, 3.4, 15, '#a9c4e8', .35, .3)
    b.arrow((31, 41), (31, 30), width=1.3)
    b.text(35.5, 38, 'the wire comes\nfrom the front'.split('\n')[0], 3.5, anchor='start')
    b.text(35.5, 42.2, 'from the front', 3.5, anchor='start')
    b.text(31, 6, 'heat from the back', 3.5, anchor='start')
    return a.grow(0, 8, 0, 0), b.grow(0, 8, 0, 0)


def count_front(hole='E1'):
    d = B.Map(118)
    c, r = f.wiring.grid(hole)
    d.pad(hole)
    x0, y0 = d.spot(0, 1)
    x, y = d.spot(c, 1)
    d.arrow((x0 - .5, y + 0), (x - 3.4, y), width=1.3)
    return d


def both_sides(hole='E1'):
    out = []
    for back in (False, True):
        d = B.Map(88, back=back)
        for one, state in ((hole, 'new'), ('A1', 'plain'), ('A14', 'plain'), ('T1', 'plain'), ('T14', 'plain')):
            d.pad(one, state)
        out.append(d)
    return out


def turn_page():
    d = sheet(40, 22)
    d.arrow((7, 17), (33, 17), bend=-.55, width=1.6)
    d.text(20, 21, 'turn it like a page', 3.4)
    return d


def dial(which):
    """The meter's knob, with the sign that it points to."""
    d = sheet(48, 46)
    circle(d, 24, 28, 12, '#dfe3df', .45)
    signs = {'beep': -45, 'ohm': 0, 'volt': 45}
    for name, turn in signs.items():
        a = (turn - 90) * pi / 180
        x, y = 24 + 18 * cos(a), 28 + 18 * sin(a)
        on = name == which
        circle(d, x, y, 5.4, '#ffcda0' if on else '#fff', .55 if on else .25)
        if name == 'ohm':
            d.text(x, y + 2, 'Ω', 6, halo=False)
        if name == 'volt':
            d.text(x, y + 1, 'V', 4.8, halo=False)
            d.path([(x - 2.4, y + 2.2), (x + 2.4, y + 2.2)], width=.4)
            d.path([(x - 2.4, y + 3.3), (x + 2.4, y + 3.3)], width=.4, dash='1.1 .7')
        if name == 'beep':
            circle(d, x - 2.2, y, .8, INK, .1)
            for k in (1.6, 2.9, 4.2):
                curve(d, f'M{x - 2.2 + k * .74:.2f} {y - k * .68:.2f}A{k} {k} 0 0 1 {x - 2.2 + k * .74:.2f} {y + k * .68:.2f}', width=.5)
    a = (signs[which] - 90) * pi / 180
    d.path([(24 - 7 * cos(a), 28 - 7 * sin(a)), (24 + 9.5 * cos(a), 28 + 9.5 * sin(a))], width=2.2)
    return d


def screw_in():
    out = []
    for k in range(3):
        d = sheet(40, 46)
        rect(d, 9, 24, 7.6, 19, '#f1f2ee')
        rect(d, 22.4, 24, 7.6, 19, '#f1f2ee')
        rect(d, 5, 20, 11, 4, FR4)
        rect(d, 23, 20, 11, 4, FR4)
        down = (-13, 0, 0)[k]
        y = 20 + down
        curve(d, f'M15.2 {y + 1}V{y + 17}L19.5 {y + 20.5}L23.8 {y + 17}V{y + 1}Z', PIN)
        for i in range(6):
            d.path([(14.8, y + 4.2 + i * 2.3), (24.2, y + 3 + i * 2.3)], width=.45)
        curve(d, f'M11.6 {y}C11.6 {y - 5} 27.4 {y - 5} 27.4 {y}Z', '#fff')
        if k == 0:
            d.arrow((32, 5), (32, 17), width=1.3)
        if k == 1:
            d.arrow((30, 9), (10, 9), bend=.35, width=1.3)
            d.text(20, 4, 'slowly', 3.6)
        if k == 2:
            for x in (13.4, 25.2):
                curve(d, f'M{x} 26l-1.6 5l2.2 3l-1.4 5', colour=ACCENT, width=.6)
            d.arrow((30, 9), (10, 9), bend=.35, width=1.3)
            d.text(20, 4, 'too far', 3.6)
            bad(d, 4.5, 9)
        out.append(d)
    return out


def cap_ways(plus, minus):
    """The capacitor from above, as it lies on the board: right, and turned round."""
    out = []
    for k, words in enumerate((f'<b>Right.</b> The stripe is over {minus}.', f'<b>Wrong.</b> The stripe is over {plus}. It can burst.')):
        d = sheet(84, 50)
        rect(d, 8, 3, 68, 44, '#fcfdf9', .3, 1.5, '#b9beb8')
        for x, name in ((37, plus), (47, minus)):
            d.path([(x, 11), (x, 19)], width=1.1)
            circle(d, x, 11, 3.3, '#ffcda0', .45)
            d.text(x, 12.3, name, 3.6, halo=False)
        rect(d, 32, 18, 20, 26, '#ffe2c6', .55, 2)
        rect(d, 47 if k == 0 else 32, 18, 5, 26, INK, .3, 1)
        for i in range(3):
            y = 23 + i * 8
            d.path([(48.2 if k == 0 else 33.2, y), (50.8 if k == 0 else 35.8, y)], '#fff', .8)
        d.note((49.5 if k == 0 else 34.5, 38), (58 if k == 0 else 26, 40), 'stripe', 4)
        (good if k == 0 else bad)(d, 14, 10, 4)
        out.append(f'<div class="grow">{d.svg()}<p>{words}</p></div>')
    return '<div class="row two">' + ''.join(out) + '</div>'


# ------------------------------------------------------------------ the room
def little_clover(d, x, y, s=1.0, faint=False):
    """Clover from the front, s mm for each 10 mm."""
    w, h = 9.6 * s, 15.2 * s
    curve(d, f'M{x - w / 2:.2f} {y}V{y - h + w / 2:.2f}A{w / 2:.2f} {w / 2:.2f} 0 0 1 {x + w / 2:.2f} {y - h + w / 2:.2f}V{y}Z', '#ffcda0', width=.4)
    d.path([(x - w / 2, y - 4.2 * s), (x + w / 2, y - 4.2 * s)], width=.3)
    for sx in (-1, 1):
        circle(d, x + sx * 2.26 * s, y - 10.5 * s, 1.35 * s, '#fff', .3)


def crib(d, x, y, w=40, h=27):
    rect(d, x, y - h, w, 2, '#fff', .4, .6)
    rect(d, x, y - 7, w, 2, '#fff', .4, .6)
    for i in range(9):
        d.path([(x + 3 + i * (w - 6) / 8, y - h + 2), (x + 3 + i * (w - 6) / 8, y - 7)], width=.4)
    for q in (x, x + w - 2.4):
        rect(d, q, y - h - 3, 2.4, h + 3, '#fff', .4, .6)


def cot_room():
    """Where it goes: a metre from the crib, with its cable covered."""
    d = sheet(182, 78)
    d.path([(4, 72), (178, 72)], width=.5)
    crib(d, 10, 72, 52, 32)
    little_clover(d, 128, 34, 1.15)
    rect(d, 126.6, 34, 2.8, 32, '#fff', .35)
    rect(d, 124.6, 62, 6.8, 7, '#fff', .4, 1)
    d.path([(62, 40), (62, 22)], width=.3)
    d.path([(122.4, 40), (122.4, 22)], width=.3)
    d.arrow((85, 25), (63, 25), width=1.1, colour=INK)
    d.arrow((99, 25), (121.4, 25), width=1.1, colour=INK)
    d.text(92, 20.4, 'at least 1 m (3 ft)', 4.2)
    d.note((129.4, 50), (140, 46), 'the cable in a cord cover,\nall the way down', 3.8)
    d.note((131.4, 65.5), (140, 63), 'a normal USB-C\nphone charger', 3.8)
    return d


def bad_places():
    """Three places where it must not be."""
    out = []
    d = sheet(56, 48)
    d.path([(2, 45), (54, 45)], width=.4)
    crib(d, 5, 45, 32, 22)
    little_clover(d, 30, 18, .8)
    curve(d, 'M30 18C30 24 22 24 24 32', width=.7)
    out.append((d.wrong(2, 2, 54, 44), 'In reach of the crib, or with a loose cable. A cord can strangle a child.'))
    d = sheet(56, 48)
    d.path([(2, 45), (54, 45)], width=.4)
    little_clover(d, 28, 17, .8)
    rect(d, 8, 25, 40, 17, '#fff', .4, 1.5)
    for i in range(9):
        d.path([(12 + i * 4, 27.5), (12 + i * 4, 39.5)], width=.5)
    for x in (18, 28, 38):
        curve(d, f'M{x} 23.5c-1.4 -1.6 1.4 -2.4 0 -4', width=.4)
    out.append((d.wrong(2, 2, 54, 44), 'Over a heater, a stove or a lamp, or in the sun. Heat harms it and spoils its readings.'))
    d = sheet(56, 48)
    curve(d, 'M12 20C6 20 6 10 14 11C15 4 27 4 28 11C36 8 39 19 31 20Z', '#fff')
    for x, y in ((14, 25), (21, 27), (28, 25), (17, 32), (25, 33)):
        curve(d, f'M{x} {y}c-1.6 2.4 1.6 2.4 0 0', '#fff')
    little_clover(d, 42, 40, .8)
    out.append((d.wrong(2, 2, 54, 44), 'Anywhere wet: a bathroom, outdoors, beside a humidifier’s mist.'))
    return out


def wall_marks():
    """The two marks, one straight above the other."""
    d = sheet(74, 84)
    gap = f.e.TOP_SCREW[1] - f.e.LOW_SCREW[1]
    s = .5
    curve(d, f'M{37 - 24} 78V{78 - 52}A24 24 0 0 1 61 {78 - 52}V78Z', '#fff', '#9aa09b', .35, ' stroke-dasharray="1.6 1.4"')
    low, high = 78 - f.e.LOW_SCREW[1] * s, 78 - f.e.TOP_SCREW[1] * s
    d.path([(37, 6), (37, 81)], '#9aa09b', .3, dash='3 1.5 .6 1.5')
    for y in (low, high):
        circle(d, 37, y, 1.6, '#ffcda0', .5)
        d.path([(33, y), (41, y)], width=.4)
        d.path([(37, y - 4), (37, y + 4)], width=.4)
    d.path([(42, high), (55, high)], width=.25)
    d.path([(42, low), (55, low)], width=.25)
    d.arrow((49, high + 9), (49, high + .5), width=.9, colour=INK)
    d.arrow((49, low - 9), (49, low - .5), width=.9, colour=INK)
    d.text(49.4, (low + high) / 2 + 1.5, f'{gap:g} mm', 4.4)
    return d


# ------------------------------------------------------------------ wires to the boards beside the main board
LOOK = {'orange': (1.6, '', '#d9660a'), 'black': (1.1, '', '#111'), 'white': (1.0, 'hollow', '#ffffff'), 'blue': (1.1, '3.4 1.9', '#1d5fbf'),
        'red': (1.5, '', '#c22a2a'), 'green': (1.1, '4 1.6', '#0c7a43'), 'yellow': (1.1, '5 1.2 1 1.2', '#8a6a00')}


def strand(d, a, b, colour, words, at=.5, bend=0.0):
    """One wire between two points, with its colour written on it."""
    (ax, ay), (bx, by) = a, b
    width, dash, ink = LOOK[colour]
    mx = (ax + bx) / 2
    path = f'M{ax:.2f} {ay:.2f}C{mx + bend:.2f} {ay:.2f} {mx + bend:.2f} {by:.2f} {bx:.2f} {by:.2f}'
    d.add(f'<path d="{path}" fill="none" stroke="#fff" stroke-width="{width + 1.4}"/>')
    if dash == 'hollow':                             # a white wire: white between two black edges
        dash = ''
        d.add(f'<path d="{path}" fill="none" stroke="{INK}" stroke-width="{width + .7}"/>')
    d.add(f'<path d="{path}" fill="none" stroke="{ink}" stroke-width="{width}" stroke-linecap="round"' + (f' stroke-dasharray="{dash}"' if dash else '') + '/>')
    t = at
    x = (1 - t) ** 3 * ax + 3 * t * (1 - t) * (mx + bend) + t ** 3 * bx
    y = (1 - t) ** 3 * ay + 3 * t * (1 - t) ** 2 * ay + 3 * t * t * (1 - t) * by + t ** 3 * by
    return d.text(x, y + 1.3, words, 3.6)


def sensor_wires(column, names, colours):
    """A sensor's four places in the order printed on it, and the holes on the main board."""
    d = sheet(182, 70)
    rows = {'3V3': 4, 'SDA': 5, 'SCL': 6, 'GND': 7}
    rect(d, 4, 10, 46, 46, '#eef0ec', .5, 2)
    c = f.wiring.COLS.index(column)
    first = 15
    m = B.Map(64, crop=(first, 19, 3, 8), title=False)
    shift = (116, 4)
    for name in B.USED:
        col, row = f.wiring.grid(name)
        if first <= col <= 19 and 3 <= row <= 8:
            m.pad(name, 'new' if col == c else 'done')
    d.add(f'<g transform="translate({shift[0]} {shift[1]})">{"".join(m.body)}</g>')
    n = len(names)
    for k, (word, pin) in enumerate(names):
        y = 16 + k * 11.4
        circle(d, 44, y, 2.3, '#ffcda0', .45)
        d.text(39, y + 1.6, word, 4.4, anchor='end', halo=False)
        x2, y2 = m.of(f'{column}{rows[pin]}')
        colour = colours[pin]
        strand(d, (46.4, y), (shift[0] + x2 - 3, shift[1] + y2), colour, colour, .2)
    again = B.Map(64, crop=(first, 19, 3, 8), title=False)
    again.body = []
    for name in B.USED:                              # what a wire passes stays readable
        col, row = f.wiring.grid(name)
        if first <= col <= 19 and 3 <= row <= 8 and col != c:
            again.pad(name, 'done')
    return d.add(f'<g transform="translate({shift[0]} {shift[1]})">{"".join(again.body)}</g>')


# Where Adafruit puts the pads of a Jewel, in mm from its middle, seen from the back with the words upright. From its board files,
# github.com/adafruit/Adafruit-NeoPixel-Jewel-7: the RGB and the SK6812 (RGBW) board have the same places. There x runs the other way, seen from the front.
JEWEL_PADS = {'PWR': (-2.04, 4.14), 'IN': (2.04, 3.96), 'OUT': (2.30, -4.00), 'GND': (-4.21, .11), 'GND 2': (-2.30, -4.20)}


def light_wires():
    """From the main board to the left flower, and on to the right one, with the pads of both backs in their places."""
    d = sheet(182, 86)
    m = B.Map(34, crop=(0, 2, 11, 14), title=False)
    for name in ('A14', 'A13', 'A12'):
        m.pad(name)
    m.pad('C13', 'done')
    m.pad('C11', 'done')
    down, k = 24, 2.62
    d.add(f'<g transform="translate(0 {down})">{"".join(m.body)}</g>')
    d.text(17, down - 3, 'main board, front', 3.8)
    places = {'left': (81, 45), 'right': (151, 45)}
    at = {}
    for side, (x, y) in places.items():
        circle(d, x, y, 11.5 * k, '#eef0ec', .5)
        for s in (-1, 1):
            circle(d, x + s * 9.5 * k, y, 1.1 * k, '#fff', .35)
        d.text(x, 9, f'{side} flower, back', 3.8)
        for name, (a, b) in JEWEL_PADS.items():
            at[side, name] = (x + a * k, y + b * k)
    for n, name in enumerate(('A14', 'A13', 'A12')):
        x, y = m.of(name)
        at[name] = (x + 3.6, y + down)
    colours = {'orange': '#d9660a', 'blue': '#1d5fbf', 'black': '#111'}

    def run(a, b, colour, one, two):
        (ax, ay), (bx, by) = at[a], at[b]
        path = f'M{ax:.1f} {ay:.1f}C{one[0]} {one[1]} {two[0]} {two[1]} {bx:.1f} {by:.1f}'
        curve(d, path, colour='#fff', width=2.6)
        curve(d, path, colour=colours[colour], width=1.35, more=' stroke-dasharray="4 1.7"' if colour == 'blue' else '')

    run('A12', ('left', 'GND'), 'black', (38, 62), (50, 42))
    run('A14', ('left', 'PWR'), 'orange', (38, 22), (44, 70))
    run('A13', ('left', 'IN'), 'blue', (52, 96), (86, 86))
    run(('left', 'GND 2'), ('right', 'GND'), 'black', (86, 6), (118, 34))
    run(('left', 'OUT'), ('right', 'IN'), 'blue', (128, 34), (118, 92))
    run(('left', 'PWR'), ('right', 'PWR'), 'orange', (88, 84), (126, 74))
    for (side, name), (x, y) in [(q, v) for q, v in at.items() if isinstance(q, tuple)]:
        free = side == 'right' and name in ('OUT', 'GND 2')
        circle(d, x, y, 2.3, '#fff' if free else '#ffcda0', .45)
        dx, dy, where = {'PWR': (-3.4, -2.2, 'end'), 'IN': (3.4, -1.6, 'start'), 'OUT': (3.6, 1.4, 'start'), 'GND': (3.6, 1.4, 'start'), 'GND 2': (-3.2, -1.6, 'end')}[name]
        d.text(x + dx, y + dy, name.split()[0], 3.9, anchor=where)
    for x, y, word in ((42, 34, 'orange'), (45, 83, 'blue'), (43, 52, 'black'), (116, 27, 'black'), (116, 48, 'blue'), (114, 78, 'orange')):
        d.text(x, y, word, 3.6)
    return d


def strip(d, y=20, fills=(), at=(9, 22, 35, 48)):
    """Four holes in a row, cut open, some of them full of solder already."""
    slab(d, 1, y, 55, at, 5)
    for x in fills:
        curve(d, f'M{x - 3.8} {y - .6}C{x - 3} {y - 3.4} {x + 3} {y - 3.4} {x + 3.8} {y - .6}L{x + 1.7} {y}V{y + 4.6}H{x - 1.7}V{y}Z', SOLDER)
    rect(d, at[0] - 3, y - 3.4, at[-1] - at[0] + 6, 1.3, PIN, .3, .6)


def row_steps():
    """One link of four holes, from the side: hold it, fix one end, fill the rest."""
    out = []
    for n in range(3):
        d = sheet(57, 31)
        full = ((), (48,), (48, 35))[n]
        strip(d, 20, full)
        if n == 0:
            curve(d, 'M3 16.2H16V18.6H3Z', '#f7edcf', width=.3)
            d.note((9, 16.4), (9, 8), 'tape', 3.6, 'middle')
            d.note((35, 17), (35, 8), 'bare leg', 3.6, 'middle')
        if n == 1:
            tip(d, 50, 16.4, 24, .74)
            curve(d, 'M3 16.2H16V18.6H3Z', '#f7edcf', width=.3)
        if n == 2:
            tip(d, 24, 16.4, 24, .74)
            curve(d, 'M4 5C10 8 15 12 20 16.4', colour=INK, width=1.4)
            curve(d, 'M4 5C10 8 15 12 20 16.4', colour=SOLDER, width=.8)
            d.text(8, 13.6, 'solder', 3.4)
        out.append(d.grow(0, 4, 0, -4))
    return out


def four_rows(bridge=False, wick=False, width=57):
    """Links i to l from above, on the back: columns T to Q, rows 7 to 4."""
    p, x0, y0 = 11, 13, 9.5
    d = sheet(width, 50)
    rect(d, 6, 3.6, 44, 45, '#fcfcf9', .25, 0, '#c9cec9')
    for i, c in enumerate('TSRQ'):
        d.text(x0 + i * p, 2.6, c, 3.6, halo=False)
    for j, r in enumerate('7654'):
        d.text(3, y0 + j * p + 1.3, r, 3.6, halo=False)
        for i in range(4):
            circle(d, x0 + i * p, y0 + j * p, 3.9, COPPER, .22)
        for i in range(4):
            circle(d, x0 + i * p, y0 + j * p, 3.3, SOLDER, .3)
        rect(d, x0 - 3.2, y0 + j * p - .75, 3 * p + 6.4, 1.5, PIN, .3, .7)
    if bridge:
        x, y = x0 + p, y0 + p
        curve(d, f'M{x - 3} {y + 1}C{x - 2} {y + 4} {x - 2} {y + 7} {x - 3} {y + 10}C{x - 1} {y + 12} {x + 1} {y + 12} {x + 3} {y + 10}C{x + 2} {y + 7} {x + 2} {y + 4} {x + 3} {y + 1}C{x + 1} {y - .4} {x - 1} {y - .4} {x - 3} {y + 1}Z', SOLDER, width=.55, colour=ACCENT)
    if wick:
        x, y = x0 + p, y0 + 1.5 * p
        d.add(f'<g transform="rotate(-28 {x} {y})">')
        rect(d, x - 5, y - 3.2, 38, 6.4, '#d99a63', .35, .6)
        for q in range(12):
            d.path([(x - 4.5 + q * 3.1, y - 3), (x - 1.8 + q * 3.1, y + 3)], width=.22)
            d.path([(x - 1.8 + q * 3.1, y - 3), (x - 4.5 + q * 3.1, y + 3)], width=.22)
        d.add('</g>')
        tip(d, x, y - .4, -40, .8)
        d.text(43, 13.5, 'wick', 3.8)
    return d


def corner_holes():
    """A screw that goes through a corner hole of the bare board, and the four corners."""
    d = sheet(170, 40)
    m = B.Map(62, title=False)
    d.add(f'<g transform="translate(0 0) scale(.86)">{"".join(m.body)}</g>')
    for x, y in f.wiring.SCREWS:
        u, v = m.spot((x - f.wiring.A1_X) / f.wiring.PITCH, 1 + (y - f.wiring.A1_Y) / f.wiring.PITCH)
        circle(d, u * .86, v * .86, 2.6, 'none', .7, '#c8521a')
    for x, words, wide in ((88, 'goes through', 2.0), (136, 'too tight: widen it', 1.1)):
        rect(d, x - 18, 26, 18 - wide, 4, '#eef0ec')
        rect(d, x + wide, 26, 18 - wide, 4, '#eef0ec')
        low = 33 if wide > 1.5 else 25.4
        rect(d, x - 3.6, low - 13, 7.2, 2.4, '#ffcda0', .45, 1)
        curve(d, f'M{x - 1.7} {low - 10.6}V{low - 1.6}L{x} {low}L{x + 1.7} {low - 1.6}V{low - 10.6}Z', '#ffcda0', width=.45)
        for k in range(4):
            d.path([(x - 1.7, low - 8.6 + 2 * k), (x + 1.7, low - 9.4 + 2 * k)], width=.3)
        d.text(x, 39, words, 3.8)
        (good if wide > 1.5 else bad)(d, x + 14, 12, 3)
    return d


def side_wires():
    """The two extras from the side: the wire goes in where the chips are, and is soldered behind."""
    d = sheet(182, 40)
    for x, name, cell in ((44, 'air quality', False), (136, 'clock', True)):
        rect(d, x - 34, 20, 50, 3, '#eef0ec', .45)
        rect(d, x - 26, 16.4, 16, 3.6, '#5c625e', .3)
        if cell:
            rect(d, x - 28, 23, 24, 6, '#fff', .45)
            d.text(x - 16, 33.4, 'coin cell', 3.6)
        curve(d, f'M{x + 9} 24.6V14C{x + 9} 6 {x + 16} 6 {x + 30} 6', width=1.5, colour='#1d5fbf')
        cone(d, x + 9, 23, 2.4, 3.6) if False else curve(d, f'M{x + 6.6} 23H{x + 11.4}L{x + 9.8} 25.4H{x + 8.2}Z', '#c9cec9', width=.35)
        d.text(x - 18, 13.6, 'chip' if not cell else 'chips', 3.6)
        d.text(x + 20, 27.6, '1.5 mm at most', 3.6, anchor='start')
        d.path([(x + 12, 24.6), (x + 19, 26.4)], width=.25)
        d.text(x - 8, 5, name + ', wires from this side', 3.8)
    return d
