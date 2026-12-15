"""Render a kit made by enclosure.py with Blender 5.2. Illustrative hardware is render-only.

    blender --background --python render.py               the blank kit in this folder
    blender --background --python render.py -- KIT_FOLDER  a family kit, such as one made with --art

Reads KIT_FOLDER/preview-meshes/scene.json for colors, layout and image paths.
"""
import bpy
import json
import sys
from pathlib import Path
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
kit=Path(args[0]).resolve() if args else Path(__file__).resolve().parent
tmp=kit/'preview-meshes'
scene=json.loads((tmp/'scene.json').read_text(encoding='utf-8'))
colors,layout,images=scene['render'],scene['layout'],scene['images']
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def mat(n,c,metal=0):
    m=bpy.data.materials.new(n)
    m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*c,1)
    b.inputs['Roughness'].default_value=.55
    b.inputs['Metallic'].default_value=metal
    return m
tray_pla=mat('Tray PLA',colors['tray'])
lid_pla=mat('Lid PLA',colors['lid'])
art_pla=mat('Art PLA',colors['art'])
ink=mat('Graphite',(.03,.021,.046))
dark=mat('Inside',(.011,.013,.018))
chrome=mat('Satin screw',(.54,.54,.55),.65)
brass=mat('Heat-set brass',(.88,.49,.12),.72)
paper=mat('Paper',(.995,.99,.98))
bg=mat('Studio',colors['backdrop'])
led=mat('Status',(.92,.55,.26))
def finish(obj,m,r=0):
    obj.data.materials.append(m)
    if r:
        b=obj.modifiers.new('Soft highlights','BEVEL')
        b.width=r;b.segments=3;b.harden_normals=True
    return obj
def load(name,m,x=0,y=0,z=0):
    bpy.ops.wm.stl_import(filepath=str(tmp/(name+'.stl')))
    o=bpy.context.object
    o.location=(x,y,z)
    return finish(o,m,.055)
def box(x,y,z,w,h,t,m,r=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z+t/2))
    o=bpy.context.object;o.dimensions=(w,h,t)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,m,r)
def disc(x,y,z,d,h,m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=d/2,depth=h,location=(x,y,z+h/2))
    return finish(bpy.context.object,m,.16)
def screw(x,y,z,d):
    disc(x,y,z,d,1.45,chrome)
    for i in [0,1]:box(x,y,z+1.45,.54 if i else d*.58,d*.58 if i else .54,.04,dark)
def aim(o,target):
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def lid(x,y,z):
    """Lid, and artwork if the kit has it, with its underside at height z."""
    group=[load('panel',lid_pla,x,y,z)]
    if scene['art']:group.append(load('art',art_pla,x,y,z))
    return group
def save(path,samples):
    path=Path(path)
    path.parent.mkdir(parents=True,exist_ok=True)
    sc.cycles.samples=samples
    jpeg=path.suffix.lower() in ('.jpg','.jpeg')
    sc.render.image_settings.file_format='JPEG' if jpeg else 'PNG'
    if jpeg:sc.render.image_settings.quality=92
    sc.render.filepath=str(path)
    bpy.ops.render.render(write_still=True)
    print('Rendered',path)

box(0,0,-4,1000,1000,4,bg)
sc.world=bpy.data.worlds.new('World');sc.world.use_nodes=True
sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(*colors['world'],1)
sc.world.node_tree.nodes.get('Background').inputs[1].default_value=.45
for n,p,pos,size,c in [('Softbox',355000,(-120,-60,220),135,(1,.94,.88)),('Rim',188000,(80,170,150),105,(1,.87,.97)),('Fill',148000,(145,-90,150),145,(.85,.92,1))]:
    data=bpy.data.lights.new(n,'AREA');data.energy=p;data.size=size;data.color=c
    o=bpy.data.objects.new(n,data);bpy.context.collection.objects.link(o);o.location=pos;aim(o,(0,0,15))
bpy.ops.object.camera_add()
cam=bpy.context.object;cam.data.type='ORTHO';cam.data.clip_end=2000
sc.camera=cam
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.use_denoising=True
sc.render.resolution_percentage=100
sc.view_settings.view_transform='AgX'

# Loose parts in print orientation, then a close look at the USB opening from the same scene.
parts=[load('back',tray_pla,-35,-2),*lid(34,2,0)]
cam.location=(45,-185,400);cam.data.ortho_scale=156
# Keep the long axis of the case upright.
aim(cam,(0,0,10));cam.rotation_euler.rotate_axis('Z',-.24)
sc.render.resolution_x=1560;sc.render.resolution_y=1450
save(images['parts'],16)
cam.location=(-35,-265,65);aim(cam,(-35,-60,16));cam.data.ortho_scale=68
sc.render.resolution_x=1100;sc.render.resolution_y=700
save(images['usb'],16)

# A closed unit beside an open tray with its inserts.
for obj in parts:obj.hide_render=True
h,face,base=layout['height'],layout['face'],layout['base']
left,right=-39,39
top=h+face
load('back',tray_pla,left)
lid(left,0,h)
for x,y in layout['screws']:screw(left+x,y,top,5.5)
for x,y in layout['leds']:disc(left+x,y,top-.4,1.95,.31,led)
sx,sy,sw,sh,st=layout['sensor']
box(left+sx,sy,h,sw,sh,st,paper,.45)
for i in range(4):
    for j in range(9):
        box(left+sx-4.8+3.2*i,sy-7.2+1.8*j,h+st,2.18,.88,.03,ink,.015)
lx,ly=layout['label']
qr=scene['qr']
box(left+lx,ly,top,30.2,30.2,.1,paper)
u=29/len(qr)
for j,line in enumerate(qr):
    for i,pixel in enumerate(line):
        if pixel=='1':box(left+lx-14.5+(i+.5)*u,ly+14.5-(j+.5)*u,top+.1,u,u,.02,dark)
load('back',tray_pla,right)
wx,wy=layout['wall_screw']
screw(right+wx,wy,base,8.1)
for x,y in layout['screws']:
    disc(right+x,y,h-.48,4.5,.48,brass)
    disc(right+x,y,h,2.65,.02,dark)
for x,y in layout['board_holes']:
    disc(right+x,y,base+3.6-.3,3.6,.3,brass)
    disc(right+x,y,base+3.6,1.7,.02,dark)
cam.location=(80,-135,375);cam.data.ortho_scale=191
aim(cam,(0,0,16));cam.rotation_euler.rotate_axis('Z',-.51)
sc.render.resolution_x=1400;sc.render.resolution_y=1200
save(images['preview'],16)
