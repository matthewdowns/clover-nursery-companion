"""Renders the housing with Blender 5.2, after preview.py has written preview-meshes/scene.npz.

    blender --background --factory-startup --python render.py -- [--views off on wall exploded explodeddark inside service fittest night home homenight] [--samples 256]

Pictures go to images/. The room, the cable and the electronics are illustrations. The light in each
flower is calculated by preview.py, not photographed.

`home` and `homenight` are the room of the front page. The phones' screens are off in them. home.json says where they are,
and app/demo/pictures.ts puts the app there."""
from argparse import ArgumentParser
import json
from math import cos, pi, radians, sin
from pathlib import Path
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector
import numpy as np

HERE = Path(__file__).resolve().parent
ap = ArgumentParser()
ap.add_argument('--views', nargs='+', default=['off', 'on', 'wall', 'exploded', 'explodeddark', 'inside', 'service', 'fittest', 'night', 'home', 'homenight'])
ap.add_argument('--samples', type=int, default=256)
ap.add_argument('--scale', type=int, default=100, help='picture size, percent')
ap.add_argument('--scene', type=Path, default=HERE / 'preview-meshes' / 'scene.npz')
ap.add_argument('--out', type=Path, default=HERE / 'images')
args = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
data = np.load(args.scene)
MM = 0.01                      # 100 mm is one Blender unit
FX, FY, FACE, HALF, JACK_Z = 22.6, 105.5, 19.0, 20.0, 11.4

# colours, sRGB
ARCH, PLANTER, SAGE, WHITE = '#F3ECE0', '#D09C80', '#7C9875', '#F4F3EF'
WALL_PAINT = '#CDD2C6'
AMBER, WARM = (1.0, 0.36, 0.07), (1.0, 0.70, 0.40)


def rgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1.0,)


class Nodes:
    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.b = self.t.nodes['Principled BSDF']

    def add(self, kind, **values):
        n = self.t.nodes.new(kind)
        for k, v in values.items():
            if k.startswith('in_'):
                key = k[3:]
                n.inputs[int(key) if key.isdigit() else key].default_value = v
            else:
                setattr(n, k, v)
        return n

    def link(self, a, b):
        self.t.links.new(a, b)


def plain(name, color, rough=.5, metal=0.0, coat=0.0):
    n = Nodes(name)
    n.b.inputs['Base Color'].default_value = rgb(color)
    n.b.inputs['Roughness'].default_value = rough
    n.b.inputs['Metallic'].default_value = metal
    n.b.inputs['Coat Weight'].default_value = coat
    return n.m


def plastic(name, color, layers=True, glow=None, tint=WARM, power=0.0):
    """Matte printed plastic: a fine plate texture in front, faint layer lines round the sides."""
    n = Nodes(name)
    n.b.inputs['Base Color'].default_value = rgb(color)
    n.b.inputs['Roughness'].default_value = .62
    n.b.inputs['Subsurface Weight'].default_value = .08
    n.b.inputs['Subsurface Radius'].default_value = (.012, .009, .007)
    at = n.add('ShaderNodeTexCoord')
    grain = n.add('ShaderNodeTexNoise', in_Scale=3.2, in_Detail=3.0)
    n.link(at.outputs['Object'], grain.inputs['Vector'])
    bump = n.add('ShaderNodeBump', in_Strength=.05, in_Distance=.002)
    n.link(grain.outputs['Fac'], bump.inputs['Height'])
    last = bump
    if layers:
        split = n.add('ShaderNodeSeparateXYZ')
        n.link(at.outputs['Object'], split.inputs[0])
        turn = n.add('ShaderNodeMath', operation='MULTIPLY', in_1=2 * pi / .2)
        n.link(split.outputs['Z'], turn.inputs[0])
        wave = n.add('ShaderNodeMath', operation='SINE')
        n.link(turn.outputs[0], wave.inputs[0])
        lines = n.add('ShaderNodeBump', in_Strength=.16, in_Distance=.0004)
        n.link(wave.outputs[0], lines.inputs['Height'])
        n.link(bump.outputs[0], lines.inputs['Normal'])
        last = lines
    n.link(last.outputs[0], n.b.inputs['Normal'])
    if glow:
        # each flower's map, laid over its window
        split = n.add('ShaderNodeSeparateXYZ')
        n.link(at.outputs['Object'], split.inputs[0])
        total = None
        for side, x in (('left', -FX), ('right', FX)):
            shift = n.add('ShaderNodeMapping', vector_type='POINT')
            shift.inputs['Location'].default_value = ((HALF - x) / (2 * HALF), (HALF - FY) / (2 * HALF), 0)
            shift.inputs['Scale'].default_value = (1 / (2 * HALF),) * 3
            n.link(at.outputs['Object'], shift.inputs['Vector'])
            image = n.add('ShaderNodeTexImage', extension='CLIP', interpolation='Cubic', image=light_map(side, glow))
            n.link(shift.outputs[0], image.inputs[0])
            if total is None:
                total = image
            else:
                add = n.add('ShaderNodeMath', operation='ADD')
                n.link(total.outputs[0], add.inputs[0])
                n.link(image.outputs[0], add.inputs[1])
                total = add
        front = n.add('ShaderNodeMath', operation='GREATER_THAN', in_1=FACE - .02)
        n.link(split.outputs['Z'], front.inputs[0])
        lit = n.add('ShaderNodeMath', operation='MULTIPLY')
        n.link(total.outputs[0], lit.inputs[0])
        n.link(front.outputs[0], lit.inputs[1])
        level = n.add('ShaderNodeMath', operation='MULTIPLY', in_1=power)
        n.link(lit.outputs[0], level.inputs[0])
        n.b.inputs['Emission Color'].default_value = (*tint, 1)
        n.link(level.outputs[0], n.b.inputs['Emission Strength'])
    return n.m


PEAK = max(float(np.percentile(data[f'glow {s} on'], 99.5)) for s in ('left', 'right'))


def light_map(side, mode):
    g = data[f'glow {side} {mode}'] / PEAK
    px = np.ones((*g.shape, 4), 'f4')
    px[..., :3] = g[..., None]
    im = bpy.data.images.new(f'{side} {mode}', g.shape[1], g.shape[0], float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(px.ravel())
    im.update()
    im.pack()
    return im


def part(name, material, move=(0, 0, 0), angle=32):
    v, f = data['v ' + name], data['f ' + name]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v.tolist(), [], f.tolist())
    me.shade_smooth()
    me.set_sharp_from_angle(angle=radians(angle))
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.rotation_euler = (pi / 2, 0, 0)
    o.scale = (MM,) * 3
    o.location = place(*move)
    me.materials.append(material)
    return o


def place(x, y, z):
    """Housing axes to Blender: the wall is upright, z comes out of it."""
    return Vector((x * MM, -z * MM, y * MM))


def tube(points, r, material, name='tube'):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = '3D', r * MM, 6, True
    s = cu.splines.new('BEZIER')
    s.bezier_points.add(len(points) - 1)
    for b, p in zip(s.bezier_points, points):
        b.co = place(*p)
        b.handle_left_type = b.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name, cu)
    cu.materials.append(material)
    bpy.context.collection.objects.link(o)
    return o


def block(x0, x1, y0, y1, z0, z1, material, bevel=1.0):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.scale = ((x1 - x0) * MM, (z1 - z0) * MM, (y1 - y0) * MM)
    o.location = place((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(material)
    if bevel:
        m = o.modifiers.new('edge', 'BEVEL')
        m.width, m.segments = bevel * MM, 4
        o.data.shade_smooth()
        o.data.set_sharp_from_angle(angle=radians(40))
    return o


def turned(profile, x, y, z, material):
    """A turned form such as a vase: (radius, height) points, standing at x, y, z."""
    n, v, f = 72, [], []
    for r, h in profile:
        v += [place(x + r * cos(2 * pi * i / n), y + h, z + r * sin(2 * pi * i / n)) for i in range(n)]
    for k in range(len(profile) - 1):
        f += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    me = bpy.data.meshes.new('turned')
    me.from_pydata([tuple(q) for q in v], [], f)
    me.shade_smooth()
    me.materials.append(material)
    o = bpy.data.objects.new('turned', me)
    o.modifiers.new('smooth', 'SUBSURF').render_levels = 3
    bpy.context.collection.objects.link(o)
    return o


def area(name, at, target, size, power, color=(1, 1, 1)):
    li = bpy.data.lights.new(name, 'AREA')
    li.energy, li.size, li.color = power, size * MM, color
    o = bpy.data.objects.new(name, li)
    bpy.context.collection.objects.link(o)
    o.location = place(*at)
    o.rotation_euler = (place(*target) - o.location).to_track_quat('-Z', 'Y').to_euler()
    return o


def camera(at, target, lens=85, size=(1600, 2000), fstop=None):
    c = bpy.data.cameras.new('camera')
    c.lens, c.clip_end, c.clip_start = lens, 200, .05
    o = bpy.data.objects.new('camera', c)
    bpy.context.collection.objects.link(o)
    o.location = place(*at)
    o.rotation_euler = (place(*target) - o.location).to_track_quat('-Z', 'Y').to_euler()
    if fstop:
        c.dof.use_dof, c.dof.focus_distance, c.dof.aperture_fstop = True, (place(*target) - o.location).length, fstop
    sc = bpy.context.scene
    sc.camera = o
    sc.render.resolution_x, sc.render.resolution_y = size
    return o


def wall(color=WALL_PAINT):
    n = Nodes('wall paint')
    n.b.inputs['Base Color'].default_value = rgb(color)
    n.b.inputs['Roughness'].default_value = .85
    at = n.add('ShaderNodeTexCoord')
    a = n.add('ShaderNodeTexNoise', in_Scale=9.0, in_Detail=5.0)
    n.link(at.outputs['Object'], a.inputs['Vector'])
    bump = n.add('ShaderNodeBump', in_Strength=.10, in_Distance=.01)
    n.link(a.outputs['Fac'], bump.inputs['Height'])
    n.link(bump.outputs[0], n.b.inputs['Normal'])
    return block(-3000, 3000, -3000, 3000, -20, 0, n.m, 0)


def oak():
    n = Nodes('oak')
    at = n.add('ShaderNodeTexCoord')
    shape = n.add('ShaderNodeMapping')
    shape.inputs['Scale'].default_value = (.5, 7, 7)
    n.link(at.outputs['Object'], shape.inputs[0])
    grain = n.add('ShaderNodeTexNoise', in_Scale=2.4, in_Detail=8.0, in_Distortion=.6)
    n.link(shape.outputs[0], grain.inputs['Vector'])
    ramp = n.add('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = rgb('#B88B5E'), rgb('#DDB98C')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .35, .68
    n.link(grain.outputs['Fac'], ramp.inputs[0])
    n.link(ramp.outputs[0], n.b.inputs['Base Color'])
    n.b.inputs['Roughness'].default_value = .5
    return n.m


def shown(name, color):
    """One flat colour, whatever the light does."""
    n = Nodes(name)
    n.b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    n.b.inputs['Specular IOR Level'].default_value = 0
    n.b.inputs['Emission Color'].default_value = rgb(color)
    n.b.inputs['Emission Strength'].default_value = 1
    return n.m


def badge(number, x, y, z=46):
    """The number of a step in the README."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=3.7 * MM, depth=.4 * MM, location=place(x, y, z), rotation=(pi / 2, 0, 0))
    bpy.context.object.data.materials.append(shown('badge', '#1D2A22'))
    part(f'number {number}', shown('number', '#FFFFFF'), (x, y, z + .4))


def housing(glow=None, tint=WARM, power=0.0, skins=('arch', 'planter')):
    part('base', plastic('white PETG', WHITE))
    if 'arch' in skins:
        part('arch', plastic('arch', ARCH, glow=glow, tint=tint, power=power))
    if 'planter' in skins:
        part('planter', plastic('planter', PLANTER))
    for skin in skins:
        if f'v {skin} inlay' in data:
            part(f'{skin} inlay', plastic(f'{skin} inlay', SAGE if skin == 'arch' else ARCH, layers=False))
    cord = plain('cable', '#EDEAE3', .45)
    part('real USB-C plug', cord)
    part('real cable tie', plain('tie', '#3B3D42', .4))
    tube([(0, 12, JACK_Z), (0, -6, JACK_Z), (0, -40, 5), (0, -120, 2.6), (0, -900, 2.6)], 2.5, cord, 'cable')


LOOK = {'perfboard': '#C39A5C', 'XIAO': '#202226', 'XIAO metal': '#C9C9C6', 'Fuse': '#D9A03A', '74AHCT14': '#2B2B2E', '100 uF': '#2E3F5C',
        '100k': '#D8C39A', '47k': '#D8C39A', '10k': '#D8C39A', '330': '#D8C39A', '100 nF': '#D9A03A', '100 nF, small': '#D9A03A',
        'STCC4 + SHT40': '#26262B', 'SGP41': '#5A2E63', 'VEML7700': '#26262B', 'clock': '#26262B', 'left Jewel': '#2A2A2E', 'right Jewel': '#2A2A2E',
        'antenna': '#C49A4A', 'washers': WHITE, 'screws': '#C9C9C6', 'top wall screw': '#C9C9C6', 'lower wall screw': '#C9C9C6'}


def electronics(up=0):
    for k, c in LOOK.items():
        steel = 'screw' in k or 'metal' in k
        part('real ' + k, plain(k, c, .3 if steel else .45, .9 if steel else 0), (0, 0, up))


def boot_key(up=0):
    part('Boot key', plastic('key', PLANTER), (0, 0, up))
    part('real key screws', plain('key screws', '#C9C9C6', .3, .9), (0, 0, up))


def wires():
    """One line for each run of wire, and the black foam."""
    runs = {'#4F7CAC': [[(-33.6, 38, 9), (-33.6, 47, 8.4), (-26, 55, 8.6), (-25.8, 74, 9.4), (-21, 82, 10), (2, 83, 10), (18, 82, 10), (25, 75, 9.5), (23.4, 66, 7.5)],
                        [(38, 21.5, 7.6), (38, 40, 8.6), (37.6, 50, 8.6), (32, 56, 9), (28, 63, 7.5)],
                        [(15.5, 26, 9), (15.5, 38, 10), (15.8, 46.5, 10), (21.8, 50, 9.8), (26, 56, 9), (30.2, 63, 7.5)]],
            '#D8A23A': [[(-36.6, 80, 10.6), (-33, 84.4, 10.6), (-24, 84.6, 10.4), (2, 84.6, 10.4), (22, 84, 10), (28, 75, 9.5), (25.8, 66, 7.5)]],
            '#C4552D': [[(-17.8, 79.5, 7), (-17.8, 84, 7.6), (-19, 87, 5.4), (-22.6, 90, 4.2), (-22.6, 96, 4.2)],
                        [(-11, 107.8, 4.6), (-5, 109.6, 4.6), (0, 110.8, 4.6), (5, 109.6, 4.6), (11, 107.8, 4.6)]],
            '#33343A': [data['lead'].tolist()]}
    for color, lines in runs.items():
        for points in lines:
            tube(points, .7 if color == '#33343A' else 1.2, plain('wire ' + color, color, .5))
    foam = plain('foam', '#26272B', 1)
    for x0, x1, y0, y1, z0, z1 in ((-36.5, -30.7, 43.2, 45.7, 2.6, 15.5), (34.6, 39.4, 43.2, 45.7, 2.6, 15.5),    # in the panel's two slots
                                   (-45.2, -38.6, 57.4, 72.0, 9.2, 16.4),                                         # over the light sensor
                                   (-27.2, -18.0, 87.4, 90.4, 2.6, 7.8), (-7.6, -4.9, 101.7, 111.0, 2.6, 5.6), (4.9, 7.6, 101.7, 111.0, 2.6, 5.6)):   # where the rings cross the wires
        block(x0, x1, y0, y1, z0, z1, foam, .6)


def start(world=(1, 1, 1), level=.3, exposure=0.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device, sc.cycles.samples, sc.cycles.use_denoising = 'CPU', args.samples, True
    sc.cycles.seed = 1
    sc.world = bpy.data.worlds.new('world')
    sc.world.use_nodes = True
    b = sc.world.node_tree.nodes['Background']
    b.inputs[0].default_value, b.inputs[1].default_value = (*world, 1), level
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = exposure
    sc.render.resolution_percentage = args.scale
    return sc


def save(name):
    sc = bpy.context.scene
    sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 92
    args.out.mkdir(exist_ok=True)
    sc.render.filepath = str(args.out / f'{name}.jpg')
    bpy.ops.render.render(write_still=True)
    print('Rendered', sc.render.filepath)


# ------------------------------------------------------------------ views
def front(name, glow=None, tint=WARM, power=0.0, key=78, fill=9, level=.26, exposure=1.9, sky=(.98, .98, 1)):
    start(sky, level, exposure)
    wall()
    housing(glow, tint, power)
    area('key', (-520, 560, 360), (0, 80, 0), 200, key, (1, .93, .84))
    area('fill', (520, 60, 600), (0, 80, 0), 420, fill, (.90, .95, 1))
    camera((0, 74, 900), (0, 74, 0), 118, (1600, 2000))
    save(name)


def view_off():
    front('front-off')


def view_on():
    front('front-on', 'on', WARM, 1.5, key=30, fill=4, level=.11, exposure=2.0)


def view_night():
    front('night', 'night', AMBER, .9, key=.55, fill=.5, level=.012, exposure=2.0, sky=(.55, .68, 1))


def vase(at):
    """With dried stems, standing on a shelf at y = -56."""
    turned([(0, 0), (20, 0), (25, 3), (31, 20), (32, 36), (26, 54), (14, 68), (10.5, 76), (12.5, 84), (11, 84), (9, 76), (9, 60)],
           at, -56, 58, plain('stoneware', '#E9E2D6', .55))
    dry = plain('dried stem', '#B99B6B', .8)
    seed = plain('seed heads', '#D8BE93', .85)
    for k, (dx, dz, h) in enumerate(((-26, 4, 122), (-4, -10, 150), (22, 6, 132), (40, 12, 104), (-44, -6, 96))):
        tip = (at + dx, h, 58 + dz)
        tube([(at, 20, 58), (at + dx * .3, h * .5 + 14, 58 + dz * .4), tip], .7, dry)
        for j in range(9):
            t = j / 8
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=(3.0 - 1.5 * t) * MM)
            o = bpy.context.object
            a = j * 2.4 + k
            o.location = place(tip[0] + dx * .012 * j + 2.2 * cos(a) * (1 - t), tip[1] - 12 + j * 3.4, tip[2] + 2.2 * sin(a) * (1 - t))
            o.scale = (.8, .8, 1.35)
            o.data.shade_smooth()
            o.data.materials.append(seed)


def view_wall():
    start((.95, .97, 1), .36, 1.4)
    wall()
    housing('on', WARM, 2.2)
    wood = oak()
    # a shelf, a vase and two books
    block(120, 420, -72, -56, 0, 120, wood, 1.5)
    vase(176)
    for x0, x1, h, c in ((262, 280, 118, '#8E9C86'), (281, 295, 104, '#D9A58A'), (296, 318, 126, '#E6D8BF')):
        block(x0, x1, -56, -56 + h, 8, 98, plain('book ' + c, c, .7), 1.2)
    # a small frame above
    block(168, 300, 168, 330, 0, 12, wood, 1.2)
    block(177, 291, 177, 321, 8, 12.4, plain('mount', '#F6F1E7', .8), 0)
    for pts, c in (([(177, 177), (291, 177), (291, 214), (262, 226), (232, 214), (204, 196), (177, 190)], '#AFBCA2'),
                   ([(177, 177), (291, 177), (291, 190), (250, 192), (214, 206), (190, 204), (177, 198)], '#D8A98F')):
        z = 12.6 if c == '#AFBCA2' else 12.8
        me = bpy.data.meshes.new('print')
        me.from_pydata([tuple(place(x, y, z)) for x, y in pts], [], [tuple(range(len(pts)))])
        me.materials.append(plain('ink ' + c, c, .9))
        bpy.context.collection.objects.link(bpy.data.objects.new('print', me))
    area('window', (-900, 420, 700), (0, 60, 0), 520, 330, (1, .95, .87))
    area('room', (700, 500, 900), (60, 60, 0), 700, 60, (.90, .95, 1))
    camera((-330, 150, 640), (62, 62, 8), 70, (2000, 1600), 5.6)
    save('nursery-wall')


def slab(w, h, corner, thick, edge, material, at):
    """A plate with round corners and a round edge, on its back at the matrix `at`."""
    cu = bpy.data.curves.new('slab', 'CURVE')
    cu.dimensions, cu.fill_mode, cu.bevel_resolution = '2D', 'BOTH', 5
    cu.extrude, cu.bevel_depth = (thick / 2 - edge) * MM, edge * MM
    r, points = corner - edge, []
    for turn, (x, y) in enumerate(((w - corner, h - corner), (corner, h - corner), (corner, corner), (w - corner, corner))):
        points += [(x + r * cos(a), y + r * sin(a)) for a in ((turn + k / 24) * pi / 2 for k in range(25))]
    line = cu.splines.new('POLY')
    line.points.add(len(points) - 1)
    line.use_cyclic_u = True
    for one, (x, y) in zip(line.points, points):
        one.co = (x * MM, y * MM, 0, 1)
    cu.materials.append(material)
    o = bpy.data.objects.new('slab', cu)
    o.matrix_world = at @ Matrix.Translation((0, 0, thick / 2 * MM))
    bpy.context.collection.objects.link(o)


def phone(x, metal, lean=radians(12)):
    """A phone on the shelf that leans on the wall. Returns the corners of its display, clockwise from the top left."""
    w, h, thick, rim = 71.6, 147.4, 7.9, 3.0
    glass = plain('glass', '#030304', .08)
    glass.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .16
    at = Matrix(((1, 0, 0, 0), (0, sin(lean), -cos(lean), 0), (0, cos(lean), sin(lean), 0), (0, 0, 0, 1)))
    at.translation = place(x, -56, h * sin(lean))
    slab(w, h, 11.4, thick, 1.6, plain('phone ' + metal, metal, .32, .85), at)
    slab(w - 2.2, h - 2.2, 10.3, .5, .2, glass, at @ Matrix.Translation((1.1 * MM, 1.1 * MM, (thick - .3) * MM)))
    return [at @ Vector((a * MM, b * MM, (thick + .2) * MM)) for a, b in ((rim, h - rim), (w - rim, h - rim), (w - rim, rim), (rim, rim))]


def room(name, size=(2400, 1280)):
    """Clover, a shelf and three phones. `housing` and the light come before."""
    wall()
    block(76, 560, -72, -56, 0, 108, oak(), 1.5)
    vase(400)
    screens = [phone(x, metal) for x, metal in ((98, '#3D4A66'), (190, '#D9C3B2'), (282, '#2A2826'))]
    camera((40, 112, 1180), (164, 46, 20), 83, size)
    save(name)
    sc = bpy.context.scene
    seen = [[world_to_camera_view(sc, sc.camera, corner) for corner in one] for one in screens]
    places = {'size': size, 'screens': [[(round(at.x * size[0], 2), round((1 - at.y) * size[1], 2)) for at in one] for one in seen]}
    (args.out / 'home.json').write_text(json.dumps(places) + '\n', encoding='utf-8')


def view_home():
    start((.95, .97, 1), .36, 1.4)
    housing('on', WARM, 2.2)
    area('window', (-900, 420, 700), (60, 60, 0), 520, 330, (1, .95, .87))
    area('room', (900, 500, 900), (200, 60, 0), 700, 60, (.90, .95, 1)).visible_glossy = False
    room('home')


def view_homenight():
    start((.55, .68, 1), .016, 2.0)
    housing('night', AMBER, .9)
    area('window', (-900, 420, 700), (60, 60, 0), 520, 9, (.62, .74, 1))
    for x in (134, 226, 318):  # What the screens give off
        area('screen', (x, 24, 40), (x, -20, 140), 62, .022, AMBER).visible_glossy = False
    room('home-night')


def view_exploded(name='exploded', paper='#BFC6B4', level=.5, key=170, fill=70):
    start((1, 1, 1), level, 1.0)
    n = Nodes('paper')
    n.b.inputs['Base Color'].default_value = rgb(paper)
    n.b.inputs['Roughness'].default_value = .9
    block(-4000, 4000, -4000, 4000, -330, -310, n.m, 0)
    white = plastic('white', WHITE)
    part('base', white)
    electronics(36)
    boot_key(66)
    for side in ('left', 'right'):
        part(side + ' liner', white, (0, 0, 84))
        part(side + ' mask', white, (0, 0, 112))
    part('arch', plastic('arch', ARCH), (0, 0, 200))
    part('arch inlay', plastic('sage', SAGE, layers=False), (0, 0, 200))
    part('planter', plastic('planter', PLANTER), (0, -24, 200))
    if 'v planter inlay' in data:
        part('planter inlay', plastic('name', ARCH, layers=False), (0, -24, 200))
    area('key', (-500, 620, 620), (0, 60, 60), 420, key, (1, .96, .9))
    area('fill', (800, 200, 700), (0, 60, 60), 700, fill, (.92, .96, 1))
    camera((-900, 420, 760), (6, 62, 112), 118, (2000, 1500))
    save(name)


def view_explodeddark():
    """The same on dark paper, for pages with a dark background."""
    view_exploded('exploded-dark', '#39434C', .16, 72, 34)


def view_inside():
    """The base with everything on it, and the numbers of the README's steps."""
    start((.98, .98, 1), .5, 1.3)
    wall()
    housing(skins=())
    electronics()
    boot_key()
    wires()
    for number, x, y in ((1, 18.4, 15.2), (2, -33, 15), (2, 50.5, 13.5), (3, -33.6, 64.7), (4, 32.2, 71.5), (5, -FX, FY), (5, FX, FY), (6, -9, 136), (7, 14, 91.5),
                         (8, -41.6, 46), (8, 44.6, 46), (8, -50.6, 64.7), (8, -31.4, 88.9), (9, -5.5, 77.5)):
        badge(number, x, y)
    area('key', (-520, 560, 460), (0, 80, 0), 300, 80, (1, .95, .88))
    area('fill', (520, 60, 600), (0, 80, 0), 420, 26, (.90, .95, 1))
    camera((0, 72, 900), (0, 72, 0), 152, (1600, 2000))
    save('inside')


def view_service():
    """The planter is off. The Boot key's pad hangs below the arch."""
    start((.98, .98, 1), .4, 1.6)
    wall()
    housing(skins=('arch',))
    electronics()
    boot_key()
    wires()
    area('key', (-420, 260, 460), (0, 40, 0), 260, 60, (1, .95, .88))
    area('fill', (420, -160, 500), (0, 40, 0), 420, 22, (.90, .95, 1))
    camera((-110, -60, 420), (0, 34, 6), 105, (2000, 1500))
    save('service')


def view_fittest():
    """The fit test's two corners: apart, with the way the arch's one goes, and together."""
    start((1, 1, 1), .3, .7)
    n = Nodes('paper')
    n.b.inputs['Base Color'].default_value = rgb('#BFC6B4')
    n.b.inputs['Roughness'].default_value = .9
    block(-4000, 4000, -4000, 4000, -20, 0, n.m, 0)
    white, clay, green = plastic('white', WHITE), plastic('clay', PLANTER), plain('arrow', '#3E5A45', .6)
    for x, y, low, up in ((-42, 0, 5, 16), (14, 26, 0, 0)):
        part('fit-lug', white, (x, y, 0))
        part('fit-tongue', clay, (x, y - low, up))
    tube([(-49, -5, 34), (-49, -5, 20), (-49, -5, 11), (-49, -3.4, 7.6), (-49, 0, 6), (-49, 7, 6), (-49, 13, 6)], .8, green, 'arrow')
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=2.4 * MM, depth=4.8 * MM, location=place(-49, 15, 6))      # it points up the wall
    bpy.context.object.data.materials.append(green)
    area('key', (-460, 260, 420), (0, 0, 0), 200, 95, (1, .96, .9))
    area('fill', (300, -300, 300), (0, 0, 0), 400, 10, (.92, .96, 1))
    camera((-190, -500, 390), (-9, 20, 12), 215, (2000, 1000))
    save('fit-test')


for v in args.views:
    globals()['view_' + v]()
