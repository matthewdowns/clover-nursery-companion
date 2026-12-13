"""Run with Blender 5.2 in background after enclosure.py. Illustrative hardware is render-only."""
import bpy
from pathlib import Path
from mathutils import Vector
out=Path(__file__).resolve().parent
tmp=out/'preview-meshes'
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
snow=mat('White PLA',(.92,.90,.885))
lav=mat('Lavender PLA',(.56,.39,.78))
ink=mat('Graphite',(.03,.021,.046))
dark=mat('Inside',(.011,.013,.018))
chrome=mat('Satin screw',(.54,.54,.55),.65)
paper=mat('Paper',(.995,.99,.98))
pcb=mat('PCB',(.035,.066,.08))
bg=mat('Studio',(.30,.235,.38))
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
parts=[load('back',snow,-35,-2),load('panel',snow,34,2)]

box(0,0,-4,1000,1000,4,bg)
sc.world=bpy.data.worlds.new('World');sc.world.use_nodes=True
sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.65,.61,.77,1)
sc.world.node_tree.nodes.get('Background').inputs[1].default_value=.45
for n,p,pos,size,c in [('Softbox',355000,(-120,-60,220),135,(1,.94,.88)),('Rim',188000,(80,170,150),105,(1,.87,.97)),('Fill',148000,(145,-90,150),145,(.85,.92,1))]:
    data=bpy.data.lights.new(n,'AREA');data.energy=p;data.size=size;data.color=c
    o=bpy.data.objects.new(n,data);bpy.context.collection.objects.link(o);o.location=pos;aim(o,(0,0,15))
bpy.ops.object.camera_add(location=(45,-185,400))
cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=156;cam.data.clip_end=2000
# Keep the long axis of the case upright.
aim(cam,(0,0,10));cam.rotation_euler.rotate_axis('Z',-.24)
sc.camera=cam
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=12;sc.cycles.use_denoising=True
sc.render.resolution_x=1560;sc.render.resolution_y=1450;sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'
sc.view_settings.view_transform='AgX'
images=out.parent/'docs'/'images'
images.mkdir(parents=True,exist_ok=True)
sc.render.filepath=str(out/'Clover-parts.png')
bpy.ops.render.render(write_still=True)

# Render the same meshes as a completed unit and as a bare tray with the lid removed.
for obj in parts:
    obj.hide_render=True
x=-37
load('back',lav,x,0)
load('panel',snow,x,0,34.4)
for dx in (-20,20):
    for y in (-54,54):
        screw(x+dx,y,37,5.6)
for dx in (-16,16):
    disc(x+dx,26,34.35,2,.15,led)
box(x,27,34.4,15.33,20.29,7,paper,.65)
for col in range(-2,3):
    for row in range(-3,4):
        box(x+col*2.65,27+row*2.5,41.37,1.65,1.42,.05,ink,.02)
load('back',lav,39,0)
brass=mat('Brass',(.89,.48,.14),.72)
for dx in (-20,20):
    for y in (-54,54):
        disc(39+dx,y,34,4.1,.4,brass)
        disc(39+dx,y,34.4,2.6,.05,ink)
cam.location=(158,-246,411)
aim(cam,(0,0,18))
cam.rotation_euler.rotate_axis('Z',-.34)
sc.render.resolution_x=1536
sc.render.resolution_y=1088
cam.data.ortho_scale=214
sc.cycles.samples=24
sc.render.image_settings.file_format='JPEG'
sc.render.image_settings.quality=92
sc.render.filepath=str(images/'enclosure.jpg')
bpy.ops.render.render(write_still=True)
cam.location=(-37,-310,101)
aim(cam,(-37,-58,18))
cam.data.ortho_scale=79
sc.render.resolution_x=1152
sc.render.resolution_y=672
sc.render.filepath=str(images/'usb.jpg')
bpy.ops.render.render(write_still=True)
