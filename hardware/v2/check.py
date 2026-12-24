"""Checks the housing against the parts it must hold and the printer that must make it.

    python check.py          every check. Ends with an error if one fails.
    python check.py --quick  leaves out the second generator run

The parts are stand-ins from data sheets (parts.py). A pass is not a test print."""
from argparse import ArgumentParser
import filecmp
from math import degrees
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

from manifold3d import Manifold
import numpy as np
from shapely import Polygon, get_parts, union_all
import trimesh

import enclosure as e
import parts as real
from parts import add as sum_, wiring

FAILED = []


def check(ok, what, detail=''):
    print(('pass  ' if ok else 'FAIL  ') + what + (f'  [{detail}]' if detail else ''))
    if not ok:
        FAILED.append(what)


def bounds(s):
    b = s.bounding_box()
    return np.array(b[:3]), np.array(b[3:])


def overlap(a, b):
    (a0, a1), (b0, b1) = bounds(a), bounds(b)
    return 0.0 if (a0 >= b1).any() or (b0 >= a1).any() else (a ^ b).volume()


# ---------------------------------------------------------------- the perfboard
def check_layout():
    """The wiring tool, the stand-ins and the housing must put the same things in the same places."""
    bad = []
    if (wiring.BOARD_X, wiring.BOARD_Y, wiring.BOARD_W, wiring.BOARD_H) != (e.BX0, e.BY0, e.BW, e.BH):
        bad.append('the board')
    if sorted((e.BX0 + x, e.BY0 + y) for x, y in wiring.SCREWS) != sorted(e.HOLES):
        bad.append('its screw holes')
    if set(wiring.PARTS) != {'XIAO', *real.HEIGHT}:
        bad.append('the list of parts')
    if abs(real.hole('E1')[0] + real.hole('K1')[0]) > 0.01:
        bad.append('the XIAO, which is off centre')
    solids = real.perfboard()
    for name, (rect, _, pins) in wiring.PARTS.items():
        for pin in pins:
            x, y = real.hole(pin)
            if solids[name].min_gap(e.cyl(x, y, e.BTOP, e.BTOP + 0.5, 0.3), 5) > 0.01:
                bad.append(f'{name} at {pin}')
    names = list(solids)
    bad += [f'{a} on {b}' for i, a in enumerate(names) for b in names[i + 1:] if overlap(solids[a], solids[b]) > 0.01 and 'perfboard' not in (a, b)]
    check(not bad, 'the wiring guide and the housing agree on where every part sits', ', '.join(bad) or f'{len(solids) - 1} parts')


def check_corners(kit):
    """The perfboard's corner holes are not where Adafruit's page says. A board of either kind must lie on its posts and take its screws."""
    bad = []
    for kind, holes in (('as measured', e.HOLES), ("as on Adafruit's page", [e.further_in(*h) for h in e.HOLES])):
        board = real.perfboard(holes)
        for x, y in holes:
            if (v := overlap(real.m2_screw(x, y, e.BTOP), kit.base)) > 0.01:
                bad.append(f'{kind}: the screw at ({x:.1f}, {y:.1f}) misses its hole by {v:.2f} mm3')
            if (v := overlap(real.m2_screw(x, y, e.BTOP), sum_(board.values()))) > 0.01:
                bad.append(f'{kind}: no room for the head at ({x:.1f}, {y:.1f})')
            grip = (e.cyl(x, y, 1.0, e.BZ - 0.4, 1.0) - e.cyl(x, y, 0, 40, 0.84)) ^ kit.base
            if grip.volume() < 0.5 * np.pi * (1.0 - 0.84 ** 2) * (e.BZ - 1.4):
                bad.append(f'{kind}: the thread at ({x:.1f}, {y:.1f}) has little to bite')
            seat = (e.cyl(x, y, e.BZ - 0.1, e.BZ, 1.9) - e.cyl(x, y, 0, 40, 1.3)) ^ kit.base
            if seat.volume() < 0.75 * np.pi * (1.9 ** 2 - 1.3 ** 2) * 0.1:
                bad.append(f'{kind}: the board hangs over its post at ({x:.1f}, {y:.1f})')
    check(not bad, 'a perfboard fits with its corner holes 2.0 or 2.4 mm from the edges', '; '.join(bad))


def check_fuse(kit):
    """A tripped fuse can pass 100 C."""
    fuse = real.perfboard()['Fuse'] ^ e.box(-60, 60, 0, 200, e.BTOP + 0.45, 40)
    front = e.box(-60, 60, 0, 200, e.BTOP, 40)                           # the perfboard shields what is behind it
    near = sorted((fuse.min_gap(s ^ front, 12.0), n) for n, s in kit.solids().items())
    wire = min(fuse.min_gap(e.box(*b), 12.0) for boxes in real.lanes().values() for b in boxes)
    check(near[0][0] >= 2.5 and wire >= 2.5, 'the fuse stands clear of plastic and loose wires', f'{near[0][0]:.1f} mm to the {near[0][1]}, {wire:.1f} mm to a wire')


def check_key(kit):
    """Turns the Boot key about the middle of its springy part, for the lowest and the tallest button."""
    board = real.perfboard()
    fixed = kit.base + board['perfboard'] + sum_(s for n, s in board.items() if n not in ('perfboard', 'XIAO')) + real.parts()['USB-C plug']
    moving = kit.key ^ e.box(-60, 60, 0, 75, 0, 40)                      # the stiff end
    x, y = e.BOOT
    reach, others, bad = [], real.xiao() - e.box(x - 1.6, x + 1.6, y - 1.4, y + 1.4, e.XIAO + 0.01, 40), []
    middle, z = (75.0 + 86.2) / 2, e.KEY_Z + e.KEY_T / 2
    for high in real.BUTTON:
        button = e.box(x - 0.7, x + 0.7, y - 0.7, y + 0.7, e.XIAO, e.XIAO + high - 0.25)      # pressed 0.25 mm
        for turn in np.arange(0, 12, 0.1):
            t = moving.translate((0, -middle, -z)).rotate((turn, 0, 0)).translate((0, middle, z))
            if (v := overlap(t, fixed)) > 0.01:
                bad.append(f'{high} mm button: stopped at {turn:.1f} degrees, {v:.2f} mm3')
                break
            if (v := overlap(t, others)) > 0.01:
                bad.append(f'{high} mm button: touches the XIAO at {turn:.1f} degrees, {v:.2f} mm3')
                break
            if overlap(t, button) > 0:
                reach.append(bounds(kit.key)[0][2] - bounds(t)[0][2])
                break
        else:
            bad.append(f'{high} mm button: out of reach')
    rest = kit.key.min_gap(real.xiao(), 5)
    if rest < 0.4:
        bad.append(f'rests {rest:.2f} mm from the XIAO')
    if bounds(kit.key ^ e.box(-60, 60, 60, 72, 0, 40))[1][0] > -x - 1.5 - 2:
        bad.append('comes too near Reset')
    x0, x1, y0, y1 = e.KEY_PAD
    finger = e.cyl((x0 + x1) / 2, y0 + 3.2, e.KEY_Z + 2.01, 60, 3.0)                          # arch on, planter off, cable in
    if overlap(finger, kit.base + kit.arch + sum_(real.parts().values())) > 0.01:
        bad.append('a blunt pen cannot get at the pad')
    check(not bad, 'the Boot key presses Boot and nothing else, with the planter off', '; '.join(bad) or f'pad moves {min(reach):.1f} to {max(reach):.1f} mm')


def check_build(kit):
    """Each board drops straight in with its wires on, each screw can be reached, and each loose wire has a way through."""
    p, bad = real.parts(), []
    lanes = {n: [e.box(*b) for b in boxes] for n, boxes in real.lanes().items()}
    for n, s in {'main board': p['main board'] + p['wires behind the board'] + p['USB-C plug'], **{n: p[n] for n in ('VEML7700', 'STCC4 + SHT40', 'SGP41', 'clock')}}.items():
        if any(overlap(s.translate((0, 0, up)), kit.base) > 0.01 for up in np.arange(0, 25, 0.5)):
            bad.append(f'{n} will not drop in')
    boards = sum_(s for n, s in p.items() if 'screw' not in n and 'USB' not in n)
    for x, y, z in real.screws():
        if overlap(e.cyl(x, y, z + 1.7, 60, 2.2), boards + kit.base) > 0.01:
            bad.append(f'no room for a screwdriver at ({x:.1f}, {y:.1f})')
    # The antenna's lead passes in front of the upper one, so the guide has the antenna stuck down after that screw.
    for x, y in (e.TOP_SCREW, (e.LOW_SCREW[0], e.LOW_SCREW[1])):
        if overlap(e.cyl(x, y, e.BASE_T + 3.4, 60, 3.5), boards + kit.base + kit.key) > 0.01:
            bad.append(f'no room for a screwdriver at the wall screw ({x:.1f}, {y:.1f})')
    solid = sum_([*kit.solids().values(), *(s for n, s in p.items()), *(real.m2_screw(*s) for s in real.screws())])
    for n, boxes in lanes.items():
        bad += [f'{n} break off after box {i + 1}' for i, (a, b) in enumerate(zip(boxes, boxes[1:])) if a.min_gap(b, 5) > 0.01]
        for i, b in enumerate(boxes):
            if (v := overlap(b, solid)) > 0.01:
                bad.append(f'{n}, box {i + 1}: {v:.2f} mm3 in the way')
    if real.lead_length() > real.LEAD:
        bad.append(f"the antenna's lead has {real.lead_length():.1f} mm to go and may be only {real.LEAD:.1f} mm long")
    ends = {'CO2 wires': ('STCC4 + SHT40', 'Q7'), 'light sensor wires': ('VEML7700', None), 'air quality wires': ('SGP41', 'S7'), 'clock wires': ('clock', 'Q4'),
            'light wires': ('left Jewel', 'A14'), 'wires between the flowers': ('left Jewel', None), 'antenna lead': ('antenna', None)}
    for n, (part, pin) in ends.items():
        if min(b.min_gap(p[part], 20) for b in lanes[n]) > 6:
            bad.append(f'{n} do not reach the {part}')
        if pin and min(b.min_gap(e.cyl(*real.hole(pin), e.BTOP, e.BTOP + 1, 0.5), 20) for b in lanes[n]) > 6:
            bad.append(f'{n} do not reach {pin}')
    check(not bad, 'boards drop in wired, screws can be reached and wires have a route', '; '.join(bad) or f'{len(real.screws()) + 3} screws, {len(lanes)} runs of wire')


# ---------------------------------------------------------------- meshes and sizes
def check_meshes(folder):
    files = sorted((folder / 'stl').glob('*.stl'))
    bad = []
    for f in files:
        t = trimesh.load(f)                      # merges equal points, as a slicer does
        edges = np.sort(t.edges, axis=1)
        _, n = np.unique(edges, axis=0, return_counts=True)
        if not (t.is_watertight and t.is_winding_consistent and t.is_volume and (n == 2).all()):
            bad.append(f.stem)
        if t.body_count != 1:
            bad.append(f'{f.stem} is in {t.body_count} pieces')
        if abs(t.bounds[0][2]) > 1e-4:
            bad.append(f'{f.stem} does not stand on the plate')
    check(files and not bad, f'{len(files)} STL files are closed, manifold, in one piece and on the plate', ', '.join(bad))


def check_sizes(kit):
    whole = kit.base + kit.arch + kit.planter
    lo, hi = bounds(whole)
    want = {'overall width': (hi[0] - lo[0], 96), 'overall height': (hi[1] - lo[1], 152), 'overall depth': (hi[2] - lo[2], 19)}
    lo, hi = bounds(kit.base)
    want.update({'base width': (hi[0] - lo[0], 91.4), 'base foot': (lo[1], 2.3), 'base top': (hi[1], 148.15)})
    a, p = (s ^ e.box(-20, 20, -10, 200, 18.1, 18.3) for s in (kit.arch, kit.planter))       # through the front, behind its bevels
    want.update({'arch foot': (bounds(a)[0][1], 43), 'planter top': (bounds(p)[1][1], 41.6), 'planter foot': (bounds(kit.planter)[0][1], 0)})
    want.update({'skins from the wall': (min(bounds(kit.arch)[0][2], bounds(kit.planter)[0][2]), 0.6)})
    bad = [f'{k} is {v:.3f}, not {w}' for k, (v, w) in want.items() if abs(v - w) > 0.02]
    form = e.Manifold.batch_hull([e.prism(e.outline(e.shoulder(z)), z, z + 0.001) for z in np.linspace(e.D - e.SHOULDER_H, e.D - 0.001, 40)]) + e.prism(e.outline(), 0, e.D - e.SHOULDER_H)
    if (v := (whole - form).volume()) > 0.5:
        bad.append(f'{v:.1f} mm3 pokes out of the smooth outside')
    check(not bad, 'outside dimensions match the design', ', '.join(bad) or '96.0 x 152.0 x 19.0')
    # thickness of the front and of each window
    bad = []
    for name, x, y, skin, t in (('left flower', -e.FX, e.FY, kit.arch, .6), ('right flower', e.FX, e.FY, kit.arch, .6),
                                ('arch front', 0, 90, kit.arch, 2.0), ('planter front', 0, 20, kit.planter, 2.0)):
        got = (skin ^ e.box(x - .5, x + .5, y - .5, y + .5, 8, 40)).volume()
        if abs(got - t) > 0.01:
            bad.append(f'{name} {got:.2f}')
    got = (kit.arch ^ e.box(-60, -40, e.LIGHT_Y - .5, e.LIGHT_Y + .5, e.LIGHT_Z - .5, e.LIGHT_Z + .5)).volume()
    if abs(got - .6) > 0.02:
        bad.append(f'light sensor window {got:.2f}')
    check(not bad, 'windows are 0.6 mm and fronts 2.0 mm', ', '.join(bad))


# ---------------------------------------------------------------- the shadow gap
def first_hit(solids, start, way):
    """Which solid each ray meets first (-1: none), and how far away."""
    best, who = np.full(len(start), np.inf), np.full(len(start), -1)
    for k, s in enumerate(solids):
        m = (s ^ e.box(-60, 60, 15, 55, -1, 40)).to_mesh()
        a, b, c = np.moveaxis(np.asarray(m.vert_properties, float)[:, :3][np.asarray(m.tri_verts, int)], 1, 0)
        u, v = b - a, c - a
        for i in range(0, len(start), 400):
            o, d = start[i:i + 400, None], way[i:i + 400, None]
            p = np.cross(d, v)
            det = (u * p).sum(-1)
            with np.errstate(all='ignore'):
                q = o - a
                x = (q * p).sum(-1) / det
                n = np.cross(q, u)
                y = (d * n).sum(-1) / det
                t = (v * n).sum(-1) / det
                t = np.where((abs(det) > 1e-9) & (x >= -1e-9) & (y >= -1e-9) & (x + y <= 1 + 1e-9) & (t > 1e-6), t, np.inf).min(1)
            nearer = t < best[i:i + 400]
            best[i:i + 400][nearer], who[i:i + 400][nearer] = t[nearer], k
    return who, best


def check_seam(kit):
    """Looks into the gap from the front, from up to 45 degrees to each side, and from up to 45 degrees above."""
    ys = np.linspace(e.GAP0 + 0.05, e.GAP1 - 0.05, 8)
    front = [(x, y, e.D) for x in np.linspace(-45.5, 45.5, 92) for y in ys]
    side = [(sx * (e.R + 0.01), y, z) for sx in (-1, 1) for z in np.linspace(1.0, 16.0, 31) for y in ys]
    start, way = [], []
    for turn in np.radians((-45, -30, -15, 0, 15, 30, 45)):
        for up in np.radians((0, 5, 15, 30, 45)):
            d = np.array((-np.sin(turn) * np.cos(up), -np.sin(up), -np.cos(turn) * np.cos(up)))
            for p in front + [q for q in side if q[0] * d[0] < 0]:
                start.append(np.array(p) - 5 * d)
                way.append(d)
    inner = sum_([*kit.liners, *kit.masks, *(s for n, s in real.parts().items() if n != 'USB-C cable')])
    start, way = np.array(start), np.array(way)
    who, far = first_hit([kit.planter, kit.arch, kit.base, inner], start, way)
    hit = start + way * np.where(np.isfinite(far), far, 0)[:, None]
    edge = (abs(hit[:, 0]) > e.R - e.WALL - 0.01) | (hit[:, 2] > e.D - e.FRONT - 0.01)       # the arch's own rim
    room = abs((start + way * (start[:, 2] / -way[:, 2])[:, None])[:, 0]) > e.R - e.WALL - 1.5   # past the back edge, to the room's wall
    bad = [f'{n} in {k} of {len(who)} sight lines' for n, k in (
        ('base', (who == 2).sum()), ('electronics', (who == 3).sum()), ('inside of the arch', ((who == 1) & ~edge).sum()), ('a hole', ((who == -1) & ~room).sum())) if k]
    check(not bad, 'nothing but the planter shows inside the shadow gap', ', '.join(bad) or f'{len(who)} sight lines')
    # one depth along the front, and one along each side
    bad, deep = [], []
    zs, xs = np.arange(1.0, 14.1, 0.5), np.arange(-43.0, 43.1, 0.5)
    for y in (e.GAP0 + 0.25, (e.GAP0 + e.GAP1) / 2, e.GAP1 - 0.25):
        for n, p, d in (('front', [(x, y, 30) for x in xs], (0, 0, -1)), ('left', [(-60, y, z) for z in zs], (1, 0, 0)), ('right', [(60, y, z) for z in zs], (-1, 0, 0))):
            _, far = first_hit([kit.planter, kit.arch, kit.base], np.array(p, float), np.tile(np.array(d, float), (len(p), 1)))
            far -= 30 - e.D if n == 'front' else 60 - e.R
            deep.append(far.min())
            if not far.max() - far.min() < 0.05 or far.min() < 1.5:
                bad.append(f'{n} at y {y:.2f} is {far.min():.1f} to {far.max():.1f} mm deep')
    check(not bad, 'the shadow gap is even, and 1.5 mm deep or more', '; '.join(bad) or f'{min(deep):.1f} mm at the shallowest')


def vent_areas(kit):
    """Open mm2 of the slots in both pocket roofs, and of the way out through the shadow gap at its tightest."""
    roof = to_shape(kit.planter.rotate((90, 0, 0)).slice(e.GAP0 - 1.0))                        # seen as (x, -z)
    slots = sum((e.rect(p[0], -14.9, p[1], -10.9) - roof).area for p in (e.POCKET_L, e.POCKET_R))
    others, way = kit.arch + kit.base, 0.0
    for x in np.arange(-45.5, 45.6, 1.0):                                                    # over the planter's edge, in 1 mm steps
        lip = kit.planter ^ e.box(x - .5, x + .5, e.GAP0 + 0.7, 46, 12.5, 18)
        if not lip.is_empty():
            way += lip.min_gap(others ^ e.box(x - .5, x + .5, 41, 50, 12.5, 20), 3.0)
    for x, behind in ((-46.5, -45.3), (46.5, 45.3)):                                         # and straight out of each side, seen as (-z, y)
        solid = to_shape((kit.planter + kit.arch + kit.base).rotate((0, -90, 0)).slice(x))
        screen = to_shape(kit.planter.rotate((0, -90, 0)).slice(behind))
        way += (e.rect(-14.9, e.GAP0, -0.6, e.GAP1) - solid - screen).area
    return slots, way


def check_vents(kit):
    slots, way = vent_areas(kit)
    check(slots >= 67 and way >= 1.4 * slots, 'the sensor pockets can breathe', f'roof slots {slots:.1f} mm2, way out through the gap {way:.1f} mm2')


# ---------------------------------------------------------------- fit
def check_fit(kit):
    house = kit.solids()
    things = real.parts()
    for i, s in enumerate(real.screws()):
        things[f'screw {i + 1}'] = real.m2_screw(*s)
    hits = []
    names = list(house)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            if (v := overlap(house[a], house[b])) > 0.01:
                hits.append(f'{a} / {b} {v:.2f} mm3')
        for b, t in things.items():
            if a == 'planter skin' and b == 'lock screw':
                continue                          # its thread bites the lip on purpose, checked below
            if (v := overlap(house[a], t)) > 0.01:
                hits.append(f'{a} / {b} {v:.2f} mm3')
    names = list(things)
    own = ({'main board', 'USB-C plug'}, {'USB-C plug', 'USB-C cable'})
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            if {a, b} not in own and (v := overlap(things[a], things[b])) > 0.01:
                hits.append(f'{a} / {b} {v:.2f} mm3')
    check(not hits, 'nothing overlaps', '; '.join(hits) or f'{len(house)} printed parts, {len(things)} stand-ins')
    # the closest approach of each skin to the electronics
    near = []
    for s in ('arch skin', 'planter skin'):
        for b, t in things.items():
            if b == 'lock screw' or 'wall screw' in b:
                continue
            near.append((house[s].min_gap(t, 3.0), s, b))
    near.sort()
    check(round(near[0][0], 3) >= 0.3, 'skins stay 0.3 mm or more from the electronics', '%.2f, %s to %s' % near[0])


def blade(sx):
    """The part of a spring that bends."""
    return e.spring(sx) ^ e.box(-60, 60, e.SPRING_Y[0], 200, -1, 20)


def without_springs(kit):
    return kit.base - blade(-1) - blade(1)


def check_springs(kit):
    """With the planter off, the arch rests on two springs in the base's edges. Bent in, they let it pass."""
    (x0, x1), (y0, y1) = e.SPRING_X, e.SPRING_Y
    arch, plate = kit.arch + sum_(kit.liners) + sum_(kit.masks), without_springs(kit)
    reach = e.STEP - (e.R - e.WALL - x1)                                 # how far the step pushes the spring in
    bad, bent = [], Manifold()
    for sx in (-1, 1):
        if overlap(arch.translate((0, -0.5, 0)), e.spring(sx)) < 0.3:
            bad.append('the arch can sink')
        x = sx * (x0 + x1) / 2
        s = blade(sx).translate((-x, -y0, 0)).rotate((0, 0, sx * degrees((reach + 0.15) / (y1 - 1 - y0)))).translate((x, y0, 0))
        if overlap(s, plate ^ e.box(-60, 60, y0 + 1, y1 + 4, -1, 20)) > 0.01:
            bad.append('a spring has no room to bend')
        bent += s
    path = [(-e.SLIDE, z) for z in np.arange(6.0, 0, -0.2)] + [(y, 0) for y in np.arange(-e.SLIDE, 0.001, 0.1)]
    if max(overlap(arch.translate((0, *p)), bent) for p in path) > 0.01:
        bad.append('the arch catches on a bent spring')
    push = 3 * 2000 * (e.SPRING_TOP * (x1 - x0) ** 3 / 12) * reach / (y1 - 0.5 - y0) ** 3     # a beam of PETG, 2000 N/mm2
    pull = push * (1 + 0.3) / (1 - 0.3)                                  # up a slope of 45 degrees, with friction
    check(not bad and 1.5 < pull < 8, 'the arch stays up with the planter off, and a firm pull frees it', ', '.join(bad) or f'about {pull:.0f} N a side')


def check_slide(kit):
    things = real.parts()
    lock = things.pop('lock screw')
    fixed = without_springs(kit) + kit.key + sum_([*things.values(), *(real.m2_screw(*s) for s in real.screws())])
    arch = kit.arch + sum_(kit.liners) + sum_(kit.masks)
    # The arch: pressed on SLIDE low, then up. The planter then goes the same way, with the arch home.
    drop = -e.SLIDE
    lanes = {n: [e.box(*b) for b in boxes] for n, boxes in real.lanes().items()}
    for name, skin, others in (('arch', arch, fixed), ('planter', kit.planter, fixed + arch)):
        worst, where = 0.0, ''
        for dy, dz in [(drop, z) for z in np.arange(24.0, 0, -0.25)] + [(y, 0) for y in np.arange(drop, 0.001, 0.05)]:
            moved = skin.translate((0, dy, dz))
            for what, v in [('a part', overlap(moved, others))] + [(n, sum(overlap(moved, b) for b in boxes)) for n, boxes in lanes.items()]:
                if v > worst:
                    worst, where = v, f'{v:.2f} mm3 into {what} at y {dy:+.2f}, z {dz:+.2f}'
        check(worst < 0.01, f'the {name} skin goes on along its path and catches no wire', where)
    # the arch hung on the base's top edge: it stops where its tongues pass the lugs, and swings flat from there
    def low(dy):
        return arch.translate((0, -dy, 0))
    upper, lower = kit.base ^ e.box(-60, 60, 100, 160, -1, 60), fixed ^ e.box(-60, 60, -1, 100, -1, 60)
    rest = next(dy for dy in np.arange(1.0, 3.0, 0.02) if overlap(low(dy), upper) > 0.01 and dy > e.ENGAGE) - 0.02
    slack = [dy for dy in np.arange(1.0, 3.0, 0.02) if max(overlap(low(dy).translate((0, 0, z)), lower) for z in np.arange(0, 6, 0.5)) < 0.01]   # between lugs and panel
    top = e.H - e.WALL                                                   # inside the arch's highest point, at its back edge
    swung = max(overlap(low(rest).translate((0, rest - top, -e.SKIN_Z0)).rotate((-a, 0, 0)).translate((0, top - rest, e.SKIN_Z0)), fixed) for a in np.arange(0, 6.1, 0.5))
    check(slack and slack[0] + 0.1 < rest < slack[-1] - 0.1 and swung < 0.01, 'the arch hooks over the base and swings flat', f'rests {rest:.2f} mm low, passes from {slack[0]:.2f} to {slack[-1]:.2f}' if slack else 'no way on')
    # the cable tie goes in and out at the front, on the wall, with everything else in place
    y0, y1 = sum(e.TIE) / 2 - 1.35, sum(e.TIE) / 2 + 1.35
    way = (e.cyl_y(0, y0, y1, e.JACK_Z, 5.95) - e.cyl_y(0, 0, 10, e.JACK_Z, 4.65)) ^ e.box(-8, 8, 0, 10, 0, e.JACK_Z)
    way += sum_(e.box(*e.span(sx, 4.6, 5.95), y0, y1, e.JACK_Z - 0.01, 60) for sx in (-1, 1))
    v = overlap(way, kit.base + kit.key + sum_(s for n, s in things.items() if n != 'cable tie'))
    check(v < 0.01, 'a cable tie can be threaded from the front', f'{v:.2f} mm3 in the way' if v >= 0.01 else '2.7 x 1.3 mm')
    # the screw backed out of its lug must let the planter slide and lift
    grip = e.LOCK_SEAT + e.M2_LONG - e.LOCK_Y
    free = lock.translate((0, -(grip + 0.1), 0))
    v = max(overlap(free.translate((0, dy, dz)), kit.base) for dy, dz in [(-y, 0) for y in np.arange(0, e.SLIDE, 0.1)] + [(drop, z) for z in np.arange(0, 15, .5)])
    check(v < 0.01 and grip >= 3.5, 'the lock screw frees the planter when backed out, and holds well when tight', f'{grip:.1f} mm in the lug')


def check_hold(kit):
    def blocked(skin, other, step):
        return overlap(skin.translate(step), other) > 0.3
    lock = real.parts()['lock screw']
    head = lock ^ e.box(-60, 60, -5, e.LOCK_SEAT, 0, 40)
    other = without_springs(kit) + kit.planter
    bad = [f'arch moves {n}' for n, s in (('out', (0, 0, .8)), ('up', (0, .8, 0)), ('down', (0, -.8, 0)), ('left', (-.8, 0, 0)), ('right', (.8, 0, 0)))
           if not blocked(kit.arch, other, s)]
    other = kit.base + kit.arch + head
    bad += [f'planter moves {n}' for n, s in (('out', (0, 0, .8)), ('up', (0, .8, 0)), ('down', (0, -.8, 0)), ('left', (-.8, 0, 0)), ('right', (.8, 0, 0)))
            if not blocked(kit.planter, other, s)]
    # each corner on its own, so no edge can be levered up
    corners = {'arch low left': (-60, 0, 40, 60), 'arch low right': (0, 60, 40, 60), 'arch top left': (-60, 0, 120, 160), 'arch top right': (0, 60, 120, 160)}
    for n, (x0, x1, y0, y1) in corners.items():
        if overlap(kit.arch.translate((0, 0, .8)), kit.base ^ e.box(x0, x1, y0, y1, 0, 40)) < 0.3:
            bad.append(n + ' is loose')
    for n, x0, x1 in (('planter left', -60, 0), ('planter right', 0, 60)):
        if overlap(kit.planter.translate((0, 0, .8)), kit.base ^ e.box(x0, x1, 30, 45, 0, 40)) < 0.3:
            bad.append(n + ' is loose')
    check(not bad, 'locked skins cannot move 0.8 mm in any direction', ', '.join(bad))


# ---------------------------------------------------------------- walls and overhangs
def to_shape(section):
    rings = [Polygon(r) for r in section.to_polygons() if len(r) > 2]
    rings.sort(key=lambda r: -r.area)
    out = Polygon()
    for r in rings:
        out = out.symmetric_difference(r.buffer(0))
    return out


def thin_spots(s, least, area=0.35):
    """Places thinner than `least`, seen in slices along all three axes."""
    found = []
    for axis, turn in (('z', (0, 0, 0)), ('y', (90, 0, 0)), ('x', (0, -90, 0))):   # turned so the axis points up
        t = s.rotate(turn)
        lo, hi = bounds(t)
        for z in np.arange(lo[2] + 0.13, hi[2], 0.8 if axis != 'z' else 0.4):
            shape = to_shape(t.slice(z))
            if shape.is_empty:
                continue
            r = least / 2 - 0.01
            left = shape.difference(shape.buffer(-r, join_style='mitre').buffer(r + 0.02, join_style='mitre'))
            for p in get_parts(left):
                if p.area > area and not p.buffer(-0.08).is_empty:
                    c = p.representative_point()
                    at = back(axis, float(z), c.x, c.y)
                    if not ball_fits(s, at, r):
                        found.append((round(p.area, 2), tuple(round(float(v), 1) for v in at)))
    return sorted(found, reverse=True)


def back(axis, z, x, y):
    return np.array({'z': (x, y, z), 'y': (x, z, -y), 'x': (z, y, -x)}[axis])


def ball_fits(s, at, r):
    """A slice through a round edge looks thin and is not. The solid is thick enough here if a ball of this size covers the spot."""
    near = s.translate(tuple(-at)) ^ Manifold.cube((4, 4, 4), True)
    ball = Manifold.sphere(r, 16)
    steps = np.arange(-4, 5) * r / 4
    for step in sorted(((x, y, z) for x in steps for y in steps for z in steps if x * x + y * y + z * z <= r * r), key=lambda q: sum(v * v for v in q)):
        if (ball.translate(step) - near).volume() < 1e-3:
            return True
    return False


def check_walls(kit):
    holes = [e.cyl(x, e.FY, 16, 20, e.RING_ID / 2 + 0.3) for x in (-e.FX, e.FX)] + [e.cyl_x(-50, -45, e.LIGHT_Y, e.LIGHT_Z, e.LIGHT_D / 2 + 0.3)]
    solid = {'base': (kit.base, 0.8), 'arch skin': (sum_([kit.arch, *holes]), 0.8), 'planter skin': (kit.planter, 0.8), 'liner': (kit.liners[0], 0.8),
             'Boot key': (kit.key, 0.8), 'washer': (e.washer(), 0.8)}
    solid.update({f'mask {k}': (e.mask(k), 0.8) for k in e.PETAL})
    bad = []
    for n, (s, least) in solid.items():
        if t := thin_spots(s, least):
            bad.append(f'{n} {len(t)} spots, first {t[0]}')
    check(not bad, 'walls are 0.8 mm or more, apart from the 0.6 mm windows', '; '.join(bad))
    bad = []
    for n, s in kit.inlay.items():
        shape = to_shape(s.slice(e.D - 0.3))
        lost = [p.area for p in get_parts(shape.difference(shape.buffer(-0.36).buffer(0.38))) if p.area > 0.4]
        if lost:
            bad.append(f'{n} {len(lost)}')
    check(not bad, 'inlay lines are wide enough for a 0.4 mm nozzle', ', '.join(bad))


def check_overhangs(prints, bridge=14.5):
    """Each 0.2 mm layer must rest on the one below, or bridge a short gap between two sides."""
    bad = []
    for name, s in prints.items():
        top = bounds(s)[1][2]
        below = None
        for z in np.arange(0.1, top, 0.2):
            layer = to_shape(s.slice(z))
            if below is not None:
                loose = layer.difference(below.buffer(0.29)).buffer(-0.12).buffer(0.12)
                for p in get_parts(loose):
                    if p.area < 0.5:
                        continue
                    held = p.buffer(0.5).intersection(below)
                    sides = [q for q in get_parts(held) if q.area > 0.05]
                    ring = np.array(p.minimum_rotated_rectangle.exterior.coords)
                    short = np.linalg.norm(np.diff(ring, axis=0), axis=1).min()
                    whole = union_all(sides).convex_hull.buffer(0.3) if sides else Polygon()
                    ok = p.difference(whole).area < 0.15 * p.area and short <= bridge
                    if not ok:
                        c = p.representative_point()
                        bad.append(f'{name} z {z:.1f} at ({c.x:.1f}, {c.y:.1f}) {p.area:.1f} mm2')
            below = layer
    check(not bad, f'every part prints without supports (bridges up to {bridge} mm)', '; '.join(bad[:8]) + (f' and {len(bad) - 8} more' if len(bad) > 8 else ''))


# ---------------------------------------------------------------- repeatability
def check_repeat():
    with TemporaryDirectory() as t:
        a, b = Path(t, 'a'), Path(t, 'b')
        for d in (a, b):
            e.generate(d, quiet=True)
        files = sorted(p.relative_to(a) for p in a.rglob('*') if p.is_file())
        diff = [str(f) for f in files if not filecmp.cmp(a / f, b / f, False)]
        old = [str(f) for f in files if not (e.HERE / f).exists() or not filecmp.cmp(a / f, e.HERE / f, False)]
        extra = [str(p.relative_to(e.HERE)) for p in [*e.HERE.glob('*.3mf'), *e.HERE.glob('stl/*')] if not (a / p.relative_to(e.HERE)).exists()]
    check(not diff, f'two runs give the same {len(files)} files, byte for byte', ', '.join(diff))
    check(not old and not extra, 'the files in this folder are up to date', ', '.join(old + extra))


def main():
    p = ArgumentParser(description=__doc__.split('\n')[0])
    p.add_argument('--quick', action='store_true')
    quick = p.parse_args().quick
    kit = e.Kit('Wren')
    if not quick:
        check_repeat()
    check_layout()
    check_corners(kit)
    check_meshes(e.HERE)
    check_sizes(kit)
    check_seam(kit)
    check_vents(kit)
    check_fit(kit)
    check_fuse(kit)
    check_key(kit)
    check_build(kit)
    check_springs(kit)
    check_slide(kit)
    check_hold(kit)
    check_walls(kit)
    check_overhangs(e.prints(kit))
    if FAILED:
        sys.exit(f'{len(FAILED)} checks failed.')
    print('All checks passed.')


if __name__ == '__main__':
    main()
