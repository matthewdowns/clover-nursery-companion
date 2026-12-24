"""The pictures of the steps, from the models. In each, what's new is dark and tinted, and what was there before is grey."""
from math import cos, pi, sin

from manifold3d import Manifold

import facts as f
from lines import ACCENT, BACKSIDE, DARK, GHOST, GREY, INK, MID, NEW, OLD, PLAIN, TABLE, TOP, WALL, WARM, Camera, Drawing, Style, Thing, draw
from models import (BACK, FOAM, RUNS, TOP as FACE, add, antenna, ball, box, chip, cyl, cyl_n, cyl_x, cyl_y, e, headers, hole, jewel, moved, on_board, perfboard, plug, real,
                    rod, run, screw, sensor, styled, tie, wire, wiring, xiao)
import things

BOARD_PARTS = ['100k', '47k', '10k', '330', '74AHCT14', '100 nF, small', '100 nF', '100 uF', 'Fuse']
KIT = things.KIT


def board(done, new=(), up=13, width=112, view=TABLE, arrows=True, extra=(), loose=()):
    """The perfboard with some parts on it, and new ones on their way in."""
    old = styled([(perfboard(), PLAIN)], OLD)
    for one in done:
        old += styled(xiao() if one == 'XIAO' else on_board(one), OLD)
    fresh = []
    for one in new:
        fresh += styled(moved(xiao() if one == 'XIAO' else on_board(one), z=up), NEW)
    d = draw([*old, *fresh, *styled(list(extra), OLD), *styled(list(loose), NEW)], view, width=width)
    if arrows and up:
        for one in new:
            holes = [hole(h) for h in wiring.PARTS['XIAO' if one == 'headers' else one][2]]
            if one in ('headers', 'XIAO', '74AHCT14'):
                xs, ys = [x for x, _ in holes], [y for _, y in holes]
                ends = [(min(xs) - 3, min(ys) - 1), (max(xs) + 3, min(ys) - 1)]
            else:
                ends = holes
            low, high = FACE + .8, FACE + up - (5 if one == 'headers' else 1.5)
            for x, y in ends:
                d.arrow(d.at(x, y, high), d.at(x, y, low), width=1.5)
    return d


# ------------------------------------------------------------------ the housing, lying on the table
def assembled(clock=True, air=True):
    """Everything on the base, by group."""
    p = real.parts()
    boards = [(perfboard(), PLAIN), *(piece for one in BOARD_PARTS + ['headers'] for piece in on_board(one, BACK - 1.2)), *xiao()]
    out = {
        'board': boards, 'light': sensor('Light'), 'co2': sensor('CO2'), 'jewels': jewel(-e.FX, e.FY) + jewel(e.FX, e.FY),
        'wires': run('CO2') + run('Light') + run('Lights') + run('Between'),
    }
    if clock:
        out['clock'] = sensor('Clock') + run('Clock')
    if air:
        out['air'] = sensor('Air') + run('Air')
    return out


FULL = assembled()


def screws_at(points, z, up=0.0):
    return [piece for x, y in points for piece in screw(x, y, z + up)]


SEATS = {
    'board': (e.HOLES, e.BTOP), 'light': (e.veml_holes(), e.BASE_T + e.POST + e.BOARD), 'clock': (e.clock_holes(), e.BASE_T + e.POST + real.CLOCK_T),
    'co2': (e.co2_holes(), e.BASE_T + e.POST_S + e.BOARD + 1.0), 'air': ([e.sgp_hole()], e.BASE_T + e.POST_S + e.BOARD + 1.0),
    'jewels': (e.jewel_holes(), e.BASE_T + e.POST_J + e.BOARD), 'key': (e.KEY_HOLES, e.KEY_Z + e.KEY_T),
}


def washers(groups, up=0.0):
    return [(e.washer().translate((x, y, e.BASE_T + e.POST_S + e.BOARD + .01 + up)), PLAIN) for one in groups for x, y in SEATS[one][0]]


def key(up=0.0):
    return moved([(KIT.key, PLAIN)], z=up)


def foam(*which):
    return [(box(*one), DARK) for name in which for one in FOAM[name]]


def on_base(old=(), new=(), screwed=(), screwing=(), up=0, screw_up=16, more_old=(), more_new=(), view=TABLE, width=150, window=None, scale=None, height=None, stuck=False):
    """The base with groups on it. `screwing`: groups whose screws are on their way in."""
    things_ = styled([(KIT.base, PLAIN)], OLD)
    for one in old:
        things_ += styled(FULL[one], OLD)
    for one in screwed:
        pts, z = SEATS[one]
        things_ += styled(screws_at(pts, z), OLD)
        if one in ('co2', 'air'):
            things_ += styled(washers([one]), OLD)
    things_ += styled(list(more_old), OLD)
    for one in new:
        things_ += styled(moved(FULL[one], z=up), NEW)
    for one in screwing:
        pts, z = SEATS[one]
        things_ += styled(screws_at(pts, z, screw_up), NEW)
        if one in ('co2', 'air'):
            things_ += styled(washers([one], screw_up * .45), NEW)
    things_ += styled(list(more_new), NEW)
    d = draw(things_, view, width=width if not scale else None, height=height, window=window, scale=scale)
    for one in screwing:
        pts, z = SEATS[one]
        for x, y in pts:
            lift = 8.5 if one not in ('co2', 'air') else 5.5
            d.path([d.at(x, y, z + screw_up - 5.6), d.at(x, y, z + .8)], INK, .25, dash='1 1')
    return d


# ------------------------------------------------------------------ on the wall
def slab(x0=-75, x1=75, y0=-34, y1=172):
    return [(box(x0, x1, y0, y1, -3, -.05), PLAIN)]


def cable(down=-34):
    return [*plug()[:2], (wire([(0, 10, e.JACK_Z), (0, 2, e.JACK_Z), (0, -8, e.JACK_Z - 1), (0, -18, 4), (0, down, 2.4)], 2.2, 18), PLAIN)]


def skin(which, x=0, y=0, z=0):
    out = [(KIT.body[which] if which in KIT.inlay else getattr(KIT, which), PLAIN)]
    if which in KIT.inlay:
        out.append((KIT.inlay[which], DARK))
    if which == 'arch':
        out += [(KIT.masks[0], MID), (KIT.masks[1], MID)]
    return moved(out, x, y, z)


def on_wall(old=(), new=(), width=None, height=None, view=WALL, extra_old=(), extra_new=(), **more):
    inside = [piece for group in FULL.values() for piece in group] + [p for one in SEATS for p in screws_at(*SEATS[one])] + key() + antenna() + foam('slots', 'light', 'rings') + washers(['co2', 'air'])
    known = {'base': [(KIT.base, PLAIN)] + inside, 'arch': skin('arch'), 'planter': skin('planter'), 'cable': cable(), 'tie': tie(), 'wall': slab()}
    lot = [t for one in old for t in styled(known[one], OLD)] + styled(list(extra_old), OLD)
    lot += [t for one in new for t in styled(known[one], NEW)] + styled(list(extra_new), NEW)
    return draw(lot, view, width=width, height=height, **more)
