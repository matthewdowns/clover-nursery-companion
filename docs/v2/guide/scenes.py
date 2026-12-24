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
    if window:
        d.add(f'<rect x=".2" y=".2" width="{d.w - .4:.2f}" height="{d.h - .4:.2f}" rx="2.4" fill="none" stroke="{GREY}" stroke-width=".3"/>')
    for one in screwing:
        pts, z = SEATS[one]
        for x, y in pts:
            lift = 8.5 if one not in ('co2', 'air') else 5.5
            d.path([d.at(x, y, z + screw_up - 5.6), d.at(x, y, z + .8)], INK, .25, dash='1 1')
    return d


# ------------------------------------------------------------------ on the wall
def slab(x0=-60, x1=60, y0=-20, y1=162):
    return [(box(x0, x1, y0, y1, -3, -.05), PLAIN)]


def cable(down=-20):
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


def K_WAYS():
    """The parts with a direction, for the skills page."""
    out = {}
    d = draw(styled(chip()), TABLE, height=26)
    x, y0 = wiring.PARTS['74AHCT14'][0][0], wiring.PARTS['74AHCT14'][0][2]
    d.grow(34, 4, 4, 4)
    d.note(d.at(x + .6, 76.2, FACE + 4), (30, 12), 'notch')
    d.note(d.at(hole('E10')[0], hole('E10')[1], FACE + 2), (30, 27), 'leg 1')
    out['chip'] = d.svg()
    d = draw(styled(on_board('100 uF', FACE - 6)), TABLE, height=30)
    d.grow(34, 3, 34, 3)
    r = wiring.PARTS['100 uF'][0]
    d.note(d.at(r[1] - .3, 61, FACE + 5), (d.w - 32, 15), 'stripe:\nminus, −')
    px, py = hole('N9')
    d.note(d.at(px, py, FACE - 1), (32, 8), 'long leg:\nplus, +')
    out['cap'] = d.svg()
    d = draw(styled(xiao(plug=False)), TABLE, height=34)
    d.grow(34, 3, 30, 3)
    d.note(d.at(*e.BOOT, e.XIAO + 1.5), (30, 9), 'button B')
    d.note(d.at(0, 45, e.XIAO + 2), (d.w - 26, d.h - 7), 'jack')
    out['xiao'] = d.svg()
    out['cell'] = draw(styled(things.cell()), TABLE, height=24).svg()
    return out


def fit_scene():
    """The two corners of the fit test: one turned over, on its way onto the other."""
    test = e.fit_test()
    lug, tongue = test['fit-lug'], test['fit-tongue']
    a = tongue.rotate((0, 180, 0))
    x0, y0, z0, *_ = a.bounding_box()
    d = draw([*styled([(lug, PLAIN)], OLD), *styled([(a.translate((-x0 + 4, -y0 - 12, -z0 + 24)), PLAIN)], NEW),
              *styled([(test['fit-screws'].translate((58, 0, 0)), PLAIN), (test['fit-windows'].translate((118, 0, 0)), PLAIN)], OLD)], TABLE, width=150)
    return d.svg()


def lift_xiao():
    d = board(['headers'], ['XIAO'], width=110, up=16, arrows=False)
    for x in (-10.5, 10.5):
        d.arrow(d.at(x, 44, FACE + 1.5), d.at(x, 44, FACE + 16), width=1.5)
    return d


def board_back(parts):
    """The board turned over like a page: its back faces up."""
    pieces = [(perfboard(), PLAIN)] + [piece for one in parts for piece in on_board(one)]
    return draw(styled(moved(pieces, turn=(0, 180, 0)), OLD), TABLE, width=72).svg()


def xiao_ways():
    """Right, and the two wrong ways to put the XIAO on."""
    from sketches import bad, good
    out = []
    middle = (0, sum(hole(h)[1] for h in wiring.PARTS['XIAO'][2]) / 14, 0)
    for k, words in enumerate(('<b>Right.</b> Jack down, parts facing you.', '<b>Wrong.</b> The jack points up, to the chip.', '<b>Wrong.</b> It lies on its face.')):
        one = xiao(plug=False)
        if k == 1:
            one = moved(one, turn=(0, 0, 180), about=middle)
        if k == 2:
            one = moved(one, turn=(0, 180, 0), about=(0, 0, FACE + 6))
        d = draw([*styled([(perfboard(), PLAIN)] + on_board('74AHCT14'), OLD), *styled(one, NEW)], TABLE, width=54)
        (good if k == 0 else bad)(d, 5, 5, 4)
        out.append(f'<div class="grow">{d.svg()}<p class="small">{words}</p></div>')
    return ''.join(out)


def done_pic():
    order = list(FULL)
    return '<div class="middle">' + on_base(old=order, screwed=[k for k in SEATS if k != 'key'], more_old=antenna() + foam('slots', 'light', 'rings') + key(), view=TOP, width=54).svg() + '</div>'


def over(pieces, z=0.0):
    """Turned over like a page, lying on its front."""
    return moved(pieces, z=e.D + z, turn=(0, 180, 0))


def arch_inside(what):
    arch = over([(KIT.body['arch'], PLAIN)])
    masks = over([(m, PLAIN) for m in KIT.masks])
    liners = over([(KIT.liners[i] if hasattr(KIT, 'liners') else KIT.liner, PLAIN) for i in range(2)])
    if what == 'masks':
        d = draw([*styled(arch, OLD), *styled(moved(masks, z=34), NEW)], TABLE, height=94)
    else:
        d = draw([*styled(arch + masks, OLD), *styled(moved(liners, z=34), NEW)], TABLE, height=94)
    for x in (-e.FX, e.FX):
        d.arrow(d.at(x - 15, e.FY, 40), d.at(x - 15, e.FY, 20), width=1.6)
    return d



def close_arch():
    pieces = [(KIT.base, PLAIN)] + [p for group in FULL.values() for p in group] + key() + antenna() + foam('slots', 'light', 'rings')
    d = draw([*styled(pieces, OLD), *styled(skin('arch', 0, -9, 30), NEW)], TABLE, height=76)
    d.arrow(d.at(56, 20, 34), d.at(56, 20, 8), width=1.8)
    d.arrow(d.at(-58, 60, 20), d.at(-58, 84, 20), width=1.8)
    return d.grow(4, 2, 4, 2)


def low_screw(down=0.0):
    """The one screw that comes in from below, through the planter's floor."""
    x, z = e.LOCK_X, e.LOCK_Z
    s = screw(0, 0, 0)[0][0].rotate((90, 0, 0)).rotate((0, 0, 0))
    return [(s.translate((x, -down, z)), PLAIN)]


def close_planter():
    d = draw([*styled([(KIT.base, PLAIN)] + [p for group in FULL.values() for p in group] + key(), OLD), *styled(skin('arch'), OLD),
              *styled(skin('planter', 0, -12, 26) + moved(low_screw(12), 0, -12, 26), NEW)], TABLE, height=76)
    d.arrow(d.at(56, 0, 34), d.at(56, 0, 8), width=1.8)
    return d.grow(4, 2, 4, 2)


def open_pic():
    d = draw([*styled([(KIT.base, PLAIN)] + [p for group in FULL.values() for p in group] + key(), OLD), *styled(skin('arch', 0, -6, 34), NEW), *styled(skin('planter', 0, -46, 0), NEW)], WALL, height=106)
    return d


def anchors():
    wall = Manifold.cube((60, 128, 3)).translate((-30, -4, -3))
    out, new = wall, []
    for x, y in (e.LOW_SCREW, e.TOP_SCREW):
        out = out - cyl_n(x, y, -4, 1, 3.4, 24)
        a = things.anchor().rotate((0, 90, 0))
        new.append((a.translate((x, y, 34)), PLAIN))
    d = draw([*styled([(out, PLAIN)], OLD), *styled(new, NEW)], WALL, height=62)
    for x, y in (e.LOW_SCREW, e.TOP_SCREW):
        d.arrow(d.at(x + 8, y, 30), d.at(x + 8, y, 3), width=1.6)
    return d


def tie_pic():
    return draw([*styled([(KIT.base, PLAIN)], OLD), *styled(tie(), NEW)], TABLE, scale=1.9, window=(0, 12, 6, 96, 44))


def without_antenna():
    """The base on the wall with everything in it but the antenna and its lead."""
    inside = [piece for group in FULL.values() for piece in group] + [p for one in SEATS for p in screws_at(*SEATS[one])] + key() + foam('slots', 'light', 'rings') + washers(['co2', 'air'])
    return [(KIT.base, PLAIN)] + inside


def wall_screws():
    """The antenna hangs at the side by its own lead, 77 mm from the socket, so that the upper hole is free."""
    x, y = real.SOCKET
    z = e.XIAO + 1.6
    lead = wire([(x, y, z), (x + 3, y + 1, z + 6), (24, y + 5, z + 7), (46, y - 2, z + 4), (55, y - 14, z), (55, y - 18, 8)], .56, 12)
    aside = [(box(45, 65, y - 58, y - 18, 6, 6.4), WARM), (lead, DARK)]
    new = [(things.wall_screw().rotate((0, 90, 0)).translate((a, b, 40)), DARK) for a, b in (e.LOW_SCREW, e.TOP_SCREW)]
    d = on_wall(['wall'], [], extra_old=without_antenna(), extra_new=new + aside, height=150)
    for a, b in (e.LOW_SCREW, e.TOP_SCREW):
        d.path([d.at(a, b, 8), d.at(a, b, 3)], INK, .3, dash='1 1')
        d.arrow(d.at(a + 9, b, 40), d.at(a + 9, b, 14), width=1.5)
    return d


def wall_antenna():
    """Close by: the antenna's lead through both guides, in front of the upper screw."""
    head = [(cyl_n(*e.TOP_SCREW, e.BASE_T, e.BASE_T + 3.2, 4.1, 28), MID)]
    return on_wall(['wall'], [], extra_old=without_antenna() + head, extra_new=antenna(), scale=1.05, window=(0, 108, 8, 116, 84))


def foam_places():
    """The six pieces of foam, with the numbers that the words use."""
    names = ['co2', 'light', 'board', 'jewels', 'wires', 'clock', 'air']
    d = on_base(old=names, screwed=['clock', 'co2', 'air', 'light', 'board', 'jewels'], more_old=antenna(), more_new=foam('slots', 'light', 'rings'), height=74, width=None)
    for n, (x0, x1, y0, y1, z0, z1) in enumerate([*FOAM['slots'], *FOAM['light'], *FOAM['rings']], 1):
        u, v = d.at((x0 + x1) / 2, (y0 + y1) / 2, z1)
        side = -1 if x0 < 0 else 1
        d.path([(u, v), (u + side * 5, v - 4)], INK, .3)
        d.add(f'<circle cx="{u + side * 6.6:.2f}" cy="{v - 5.4:.2f}" r="2.5" fill="#fff" stroke="{INK}" stroke-width=".35"/>')
        d.text(u + side * 6.6, v - 4.2, str(n), 3.6, halo=False)
    return d


def wall_arch():
    d = on_wall(['wall', 'base', 'cable', 'tie'], extra_new=skin('arch', 0, -10, 26), height=90)
    d.arrow(d.at(56, 60, 26), d.at(56, 60, 4), width=1.6)
    d.arrow(d.at(-56, 60, 26), d.at(-56, 88, 26), width=1.6)
    return d


def wall_planter():
    d = on_wall(['wall', 'base', 'cable', 'tie', 'arch'], extra_new=skin('planter', 0, -9, 26), height=90)
    d.arrow(d.at(56, 16, 30), d.at(56, 16, 6), width=1.6)
    d.arrow(d.at(-56, 6, 26), d.at(-56, 34, 26), width=1.6)
    return d


def boot_pic():
    """The planter off and the arch on: the key above its name."""
    d = draw([*styled([(KIT.base, PLAIN)] + [p for group in FULL.values() for p in group] + tie(), OLD), *styled(skin('arch'), OLD), *styled(key(), NEW)], WALL, width=54)
    return d.svg()
