"""Checks the housing against the parts it must hold and the printer that must make it.

    python check.py          every check. Ends with an error if one fails.
    python check.py --quick  leaves out the second generator run

The parts are stand-ins from data sheets (parts.py). A pass is not a test print."""
from argparse import ArgumentParser
import filecmp
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

from manifold3d import Manifold, OpType
import numpy as np
from shapely import Polygon, get_parts, union_all
import trimesh

import enclosure as e
import parts as real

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
    want.update({'base width': (hi[0] - lo[0], 91.4), 'base foot': (lo[1], 2.3), 'base top': (hi[1], 147.9)})
    a, p = (s ^ e.box(-20, 20, -10, 200, 18.1, 18.3) for s in (kit.arch, kit.planter))       # through the front, behind its bevels
    want.update({'arch foot': (bounds(a)[0][1], 43), 'planter top': (bounds(p)[1][1], 40), 'planter foot': (bounds(kit.planter)[0][1], 0)})
    want.update({'skins from the wall': (min(bounds(kit.arch)[0][2], bounds(kit.planter)[0][2]), 0.6)})
    bad = [f'{k} is {v:.3f}, not {w}' for k, (v, w) in want.items() if abs(v - w) > 0.02]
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


# ---------------------------------------------------------------- fit
def check_fit(kit, kind):
    house = kit.solids()
    things = real.parts(kind)
    bench = things.pop('bench USB plug')
    for i, s in enumerate(real.screws()):
        things[f'screw {i + 1}'] = s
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
    own = ({'main board', 'USB-C plug'}, {'USB-C plug', 'USB-C cable'}, {'main board', 'light plug'}, {'main board', 'sensor plugs at board'},
           {'main board', 'back of perfboard'})
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            mates = {a, b} in own or {a, b} in ({'STCC4 + SHT41', 'cable STCC4'}, {'SGP41', 'cable SGP41'}, {'VEML7700', 'cable VEML7700'})
            if not mates and (v := overlap(things[a], things[b])) > 0.01:
                hits.append(f'{a} / {b} {v:.2f} mm3')
    if (v := overlap(kit.base, bench)) > 0.01:
        hits.append(f'base / USB plug in the XIAO {v:.2f} mm3')
    check(not hits, f'{kind}: nothing overlaps', '; '.join(hits) or f'{len(house)} printed parts, {len(things)} stand-ins')
    # the closest approach of each skin to the electronics
    near = []
    for s in ('arch skin', 'planter skin'):
        for b, t in things.items():
            if b == 'lock screw' or 'wall screw' in b:
                continue
            near.append((house[s].min_gap(t, 3.0), s, b))
    near.sort()
    check(near[0][0] >= 0.3, f'{kind}: skins stay 0.3 mm or more from the electronics', '%.2f, %s to %s' % near[0])


def check_slide(kit, kind):
    things = real.parts(kind)
    things.pop('bench USB plug')
    lock = things.pop('lock screw')
    fixed = kit.base + sum_([*things.values(), *real.screws()])
    arch = kit.arch + sum_(kit.liners) + sum_(kit.masks)
    # The arch: pressed on SLIDE low, then up. The planter then goes the same way, with the arch home.
    drop = -e.SLIDE
    for name, skin, others in (('arch', arch, fixed), ('planter', kit.planter, fixed + arch)):
        worst, where = 0.0, ''
        for dy, dz in [(drop, z) for z in np.arange(24.0, 0, -0.25)] + [(y, 0) for y in np.arange(drop, 0.001, 0.05)]:
            v = overlap(skin.translate((0, dy, dz)), others)
            if v > worst:
                worst, where = v, f'{v:.2f} mm3 at y {dy:+.2f}, z {dz:+.2f}'
        check(worst < 0.01, f'{kind}: the {name} skin goes on along its path', where)
    # the screw backed out of its insert must let the planter slide and lift
    free = lock.translate((0, -(e.LOCK_SEAT + 5 - e.LOCK_Y + 0.1), 0))
    v = max(overlap(free.translate((0, dy, dz)), kit.base) for dy, dz in [(-y, 0) for y in np.arange(0, e.SLIDE, 0.1)] + [(drop, z) for z in np.arange(0, 15, .5)])
    check(v < 0.01 and e.LOCK_SEAT + 5 - e.LOCK_Y >= 2.8, f'{kind}: the lock screw frees the planter when backed out, and fills its insert when tight',
          f'{e.LOCK_SEAT + 5 - e.LOCK_Y:.1f} mm in the insert')


def sum_(solids):
    return Manifold.batch_boolean(list(solids), OpType.Add)


def check_hold(kit):
    def blocked(skin, other, step):
        return overlap(skin.translate(step), other) > 0.3
    lock = real.parts()['lock screw']
    head = lock ^ e.box(-60, 60, -5, e.LOCK_SEAT, 0, 40)
    other = kit.base + kit.planter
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
    solid = {'base': (kit.base, 0.8), 'arch skin': (sum_([kit.arch, *holes]), 0.8), 'planter skin': (kit.planter, 0.8), 'liner': (kit.liners[0], 0.8)}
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
    check_meshes(e.HERE)
    check_sizes(kit)
    for kind in ('perf', 'pcb'):
        check_fit(kit, kind)
        check_slide(kit, kind)
    check_hold(kit)
    check_walls(kit)
    check_overhangs(e.prints(kit))
    if FAILED:
        sys.exit(f'{len(FAILED)} checks failed.')
    print('All checks passed.')


if __name__ == '__main__':
    main()
