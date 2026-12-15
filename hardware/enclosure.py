"""Clover. Parametric wall enclosure in millimeters, with an optional family lid.

    python enclosure.py                       blank lid kit, written to this folder
    python enclosure.py --art path/to/art.py  family kit, written next to the art file

An art module decorates the lid. It defines artwork(clover), which receives this module and
returns shapely geometry in lid coordinates: origin at the case center, y toward the sensor.
The geometry is raised RELIEF above the lid in a second filament. Use the helpers below
(rr, disk, oval, stroke, bez, flower) and the layout constants (SCREWS, LEDS, SY, QR).
Optional settings: NAME, KIT, MATERIAL, RELIEF and RENDER. See docs/enclosure.md.
"""
from argparse import ArgumentParser
import importlib.util
import json
from math import sin, cos, pi
from pathlib import Path
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import numpy as np
import manifold3d as m
import trimesh as tm
from shapely import Point, LineString, box, union_all, Polygon, affinity, get_parts
import lib3mf
HERE=Path(__file__).resolve().parent
W,H,R=52,120,8
WALL,BASE,HEIGHT,FACE=2.6,3.2,34.4,2.6
RELIEF=.6
SENSOR=(15.33,20.29,7)
WINDOW=(16,21)
SY=27
# Center of the QR label on the lid.
QR=-4
LEDS=((-16,26),(16,26))
# Front edge, height above the wall-facing surface. Size to the mating overmould.
USB_W,USB_H,USB_Z=10.4,5.6,9.8
PILOT,DEPTH,POST,CLEAR=4.1,7.0,9.6,3.5
SCREWS=[(i*20,j*54) for i in [-1,1] for j in [-1,1]]
# NodeMCU 1.0 mounting holes: 21 x 44 center to center, centered on the 25.5 x 48.25 PCB.
BOARD_Y=-56+48.25/2
BOARD_Z=BASE+3.6
BOARD_HOLES=[(x,BOARD_Y+y) for x in (-10.5,10.5) for y in (-22,22)]
M=m.Manifold

# Lid drawing helpers -------------------------------------------------------------------------
def disk(x,y,r):
    return Point(x,y).buffer(r,quad_segs=16)
def rr(w,h,r,x=0,y=0):
    return box(x-w/2+r,y-h/2+r,x+w/2-r,y+h/2-r).buffer(r,quad_segs=16)
def stroke(points,width=1.12):
    return LineString(points).buffer(width/2,quad_segs=7)
def bez(start,*segments):
    """Points along cubic Bezier segments, each given as (control1, control2, end)."""
    path=[start]
    for c1,c2,end in segments:
        a,b,c,d=map(np.array,(path[-1],c1,c2,end))
        path.extend((1-t)**3*a+3*t*(1-t)**2*b+3*t*t*(1-t)*c+t**3*d for t in np.linspace(.05,1,20))
    return path
def oval(x,y,a,b,deg=0):
    return affinity.rotate(affinity.scale(disk(x,y,1),a,b),deg)
def flower(x,y,r,hole=0):
    """Five petals around a center. Pass hole to leave a screw head or LED opening."""
    petals=[]
    for i in range(5):
        ang=i*2*pi/5
        petals.append(oval(x+r*.57*sin(ang),y+r*.57*cos(ang),r*.33,r*.45,-ang*180/pi))
    return union_all([disk(x,y,r*.56)]+petals)-disk(x,y,hole or .67)

# Solids ------------------------------------------------------------------------------------------
def prism(shape,z,t):
    paths=[]
    for p in get_parts(shape):
        if p.area<.0001:continue
        from shapely.geometry.polygon import orient
        p=orient(p,sign=1)
        paths.extend(np.asarray(ring.coords)[:-1] for ring in (p.exterior,*p.interiors))
    return M.extrude(m.CrossSection(paths),t-z).translate((0,0,z))
def block(w,h,z,t,x=0,y=0):
    return M.cube((w,h,t-z)).translate((x-w/2,y-h/2,z))
def cyl(d,z,t,x=0,y=0,d2=None):
    return M.cylinder(t-z,d/2,(d if d2 is None else d2)/2,64).translate((x,y,z))
def blank(w,h,r,t):
    # Offset rounded corners by exactly 0.5 in XY over the first 0.5 mm.
    part=prism(rr(w,h,r),.5,t)
    foot=block(w-2*r,h-2*r,0,.5)
    for i in [-1,1]:
        for j in [-1,1]:
            foot+=cyl(2*r-1,0,.5,i*(w/2-r),j*(h/2-r),2*r)
    return part+foot.hull()
def bore(d,x,y,t):
    return cyl(d,-1,t+1,x,y)+cyl(d+1.2,-.1,.5,x,y,d)
def aperture(x,y,t):
    w,h=WINDOW
    # Square corners, 45 degree underside lead-in.
    return block(w,h,-1,t+1,x,y)+(block(w+1.2,h+1.2,-.2,-.1,x,y)+block(w,h,.4,.5,x,y)).hull()
def post(x,y,z,top=HEIGHT):
    # M3 x 5 heat set. Narrow leading end 3.9, knurl OD 4.5.
    return cyl(POST,z,top,x,y)-cyl(PILOT,top-DEPTH,top+1,x,y)-cyl(PILOT,top-.3,top+.1,x,y,PILOT+.8)
def socket():
    x=USB_W/2
    lo=USB_Z-USB_H/2
    hi=USB_Z+USB_H/2
    c=.6
    port=Polygon([(-x+c,lo),(x-c,lo),(x,lo+c),(x,hi-c),(x-c,hi),(-x+c,hi),(-x,hi-c),(-x,lo+c)])
    return prism(port,55,64).rotate((90,0,0))
def tray():
    a=blank(W,H,R,HEIGHT)-prism(rr(W-2*WALL,H-2*WALL,R-WALL),BASE,HEIGHT+1)
    for x,y in SCREWS:
        a+=post(x,y,BASE-.1)
    a-=bore(4.4,0,50,BASE)
    # Blind bores for M2 x 3 heat-set inserts, with a 2.7 mm pilot end.
    for x,y in BOARD_HOLES:
        a+=cyl(5.6,BASE-.1,BOARD_Z,x,y)
        a-=cyl(2.8,BOARD_Z-4.2,BOARD_Z+1,x,y)
        a-=cyl(2.8,BOARD_Z-.3,BOARD_Z+.1,x,y,3.6)
    a-=socket()
    for x in [-11,-5.5,0,5.5,11]: a-=block(2.6,8,HEIGHT-9,HEIGHT+1,x,59)
    for x in [-13,13]:a-=block(2.5,8,HEIGHT-9,HEIGHT+1,x,-59)
    return a
def front():
    a=blank(W,H,R,FACE)-aperture(0,SY,FACE)
    for x,y in LEDS: a-=bore(2,x,y,FACE)
    for x,y in SCREWS: a-=bore(CLEAR,x,y,FACE)
    return a
def mesh(obj):
    assert obj.status()==m.Error.NoError and obj.volume()>0
    a=obj.to_mesh()
    t=tm.Trimesh(a.vert_properties[:,:3],a.tri_verts,process=False)
    assert t.is_volume and t.is_watertight and t.is_winding_consistent
    return t

# Output ------------------------------------------------------------------------------------------
def write3mf(path,objects,layout,kit):
    # Core 3MF. Mesh coordinates are plate-local. Components preserve artwork registration.
    materials='<base name="White PLA" displaycolor="#FFFFFF"/>'
    if kit['art']:
        materials+='<base name="%s" displaycolor="%s"/>'%tuple(kit['material'])
    model=['<?xml version="1.0" encoding="UTF-8"?>','<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
    f'<metadata name="Title">{kit["name"]} Nursery Companion</metadata><resources>',
    f'<basematerials id="1">{materials}</basematerials>']
    for k,(name,t,color) in objects.items():
        model.append(f'<object id="{k}" type="model" name="{name}" pid="1" pindex="{color}"><mesh><vertices>')
        model.extend('<vertex x="%.6f" y="%.6f" z="%.6f"/>'%tuple(v) for v in t.vertices)
        model.append('</vertices><triangles>')
        model.extend('<triangle v1="%d" v2="%d" v3="%d"/>'%tuple(v) for v in t.faces)
        model.append('</triangles></mesh></object>')
    builds=[]
    for n,(ids,x,y) in enumerate(layout,20):
        if len(ids)==1:obj=ids[0]
        else:
            obj=n
            model.append(f'<object id="{obj}" type="model" name="{kit["name"]} face"><components>')
            model.extend(f'<component objectid="{k}"/>' for k in ids)
            model.append('</components></object>')
        builds.append(f'<item objectid="{obj}" transform="1 0 0 0 1 0 0 0 1 {x} {y} 0"/>')
        for k in ids:
            bounds=objects[k][1].bounds+[x,y,0]
            assert min(bounds[0][:2])>28 and max(bounds[1])<250 and bounds[0][2]>=0
    model+=['</resources><build>',*builds,'</build></model>']
    with ZipFile(path,'w',ZIP_DEFLATED) as z:
        # A fixed timestamp keeps regenerated files byte-identical when nothing changed.
        def writestr(name,data):
            z.writestr(ZipInfo(name,(1980,1,1,0,0,0)),data,ZIP_DEFLATED)
        writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        writestr('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        writestr('3D/3dmodel.model',''.join(model))
    wrapper=lib3mf.get_wrapper()
    test=wrapper.CreateModel()
    reader=test.QueryReader('3mf')
    reader.SetStrictModeActive(True)
    reader.ReadFromFile(str(path))
    print(path.name,'3MF warnings',reader.GetWarningCount())
    it=test.GetMeshObjects()
    while it.MoveNext():assert it.GetCurrentMeshObject().IsManifoldAndOriented()
def label(path):
    """Write a 29 mm QR code to nursery-companion.local with a rounded 30.2 mm cut guide."""
    import qrcode
    q=qrcode.QRCode(border=4,box_size=1,error_correction=qrcode.constants.ERROR_CORRECT_M)
    q.add_data('http://nursery-companion.local/')
    q.make(fit=True)
    size=len(q.get_matrix())
    qrpath=''.join(f'M{x} {y}h1v1h-1z' for y,row in enumerate(q.get_matrix()) for x,on in enumerate(row) if on)
    # Inset the cut line 0.2 mm from the frame on every side.
    path.write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" width="34mm" height="34mm" viewBox="0 0 34 34">\n'
        '  <rect width="34" height="34" fill="white"/>\n'
        f'  <svg x="2.5" y="2.5" width="29" height="29" viewBox="0 0 {size} {size}" '
        f'shape-rendering="crispEdges"><path d="{qrpath}"/></svg>\n'
        '  <rect x="1.9" y="1.9" width="30.2" height="30.2" rx="1.4" '
        'fill="none" stroke="#777" stroke-width="0.15"/>\n'
        '</svg>\n',
        encoding="utf-8",
        newline="\n",
    )
    return [''.join('1' if c else '0' for c in row) for row in q.get_matrix()]
def load_art(path):
    spec=importlib.util.spec_from_file_location('clover_lid_art',path)
    art=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(art)
    if not callable(getattr(art,'artwork',None)):
        sys.exit(f'{path} must define artwork(clover).')
    return art
def settings(art,out):
    """Names, filaments, image paths and render colors for the kit."""
    name=getattr(art,'NAME','Clover') if art else 'Clover'
    render={'tray':(.92,.90,.885),'lid':(.92,.90,.885),'art':(.22,.45,.29),
            'backdrop':(.22,.29,.25),'world':(.60,.69,.63)}
    if art:
        images={'parts':out/f'{name}-parts.png','preview':out/f'{name}-preview.png','usb':out/'USB-detail.png'}
    else:
        render['tray']=(.25,.47,.32)
        images={'parts':out/'Clover-parts.png','preview':out.parent/'docs'/'images'/'enclosure.jpg',
                'usb':out.parent/'docs'/'images'/'usb.jpg'}
    custom=dict(getattr(art,'RENDER',{})) if art else {}
    for key,value in custom.pop('images',{}).items():
        images[key]=out/value
    render.update(custom)
    return {'name':name,'kit':getattr(art,'KIT',name) if art else name,'art':bool(art),
            'material':list(getattr(art,'MATERIAL',('Accent PLA','#4F8A5B'))) if art else None,
            'relief':getattr(art,'RELIEF',RELIEF) if art else 0,'render':render,
            'images':{k:str(v) for k,v in images.items()}}

def generate(art=None,out=HERE):
    kit=settings(art,out)
    tmp=out/'preview-meshes'
    tmp.mkdir(exist_ok=True)
    back=tray()
    face=front()
    relief=prism(art.artwork(sys.modules[__name__]),FACE,FACE+kit['relief']) if art else None
    lid=face+relief if art else face
    print('parts',len(back.decompose()),len(face.decompose()),*([len(relief.decompose())] if art else []))
    assert len(back.decompose())==len(face.decompose())==1
    assert len(lid.decompose())==1,'The artwork must join the lid as one piece.'
    board=block(25.5,48.25,BOARD_Z,BOARD_Z+12,0,BOARD_Y)
    sensor=block(15.33,20.29,HEIGHT,HEIGHT+7,0,SY)
    breakout=block(13.05,36.5,HEIGHT-1.39,HEIGHT,0,SY-4)
    # 0.3 mm per side. Chamfer the four corners of the sample plug.
    path=rr(USB_W-.6,USB_H-.6,.9,0,USB_Z)
    cable=prism(path,55.75,64).rotate((90,0,0))
    wallhead=cyl(9,BASE,BASE+4,0,50)
    assembled=back+lid.translate((0,0,HEIGHT))
    leads=block(25.5,48.25,BASE+15.6,HEIGHT-.6,0,BOARD_Y)
    lamps=[]
    for x,y in LEDS:
        lamp=cyl(6.5,HEIGHT-14,HEIGHT,x,y)
        for other in [sensor,breakout,board,leads,*lamps]:
            assert (lamp^other).volume()<1e-5
        assert (cyl(1.99,HEIGHT-.2,HEIGHT+FACE+1,x,y)^assembled).volume()<1e-5
        lamps.append(lamp)
    for a in [board,sensor,breakout,cable,wallhead,leads,*lamps]:
        assert (a^assembled).volume()<.00001
    for x,y in SCREWS:
        shaft=cyl(3,HEIGHT+FACE-8,HEIGHT+FACE,x,y)
        head=cyl(5.6,HEIGHT+FACE,HEIGHT+FACE+2,x,y)
        assert ((head+shaft)^assembled).volume()<1e-5
        assert (back^cyl(PILOT-.02,HEIGHT-DEPTH,HEIGHT+.01,x,y)).volume()<1e-5
        assert (POST-4.5)/2>=2
    (tmp/'art.stl').unlink(missing_ok=True)
    parts=[('back',back),('panel',face),*([('art',relief)] if art else []),('board',board),('sensor',sensor),('pcb',breakout)]
    for k,v in parts:
        t=mesh(v)
        print(k,t.extents.round(3),round(t.volume,1),len(t.faces))
        t.export(tmp/(k+'.stl'))
    qr=label(out/'Label-29mm.svg')
    scene={**kit,'qr':qr,'layout':{'height':HEIGHT,'face':FACE,'base':BASE,'screws':SCREWS,'leds':LEDS,
           'sensor':[0,SY,*SENSOR],'label':[0,QR],'board_holes':BOARD_HOLES,'wall_screw':[0,50]}}
    (tmp/'scene.json').write_text(json.dumps(scene,indent=1),encoding='utf-8',newline='\n')
    gauge=blank(38,28,3,FACE)-aperture(-7,0,FACE)-bore(CLEAR,12,7,FACE)
    gauge+=post(12,-6,FACE-.2,FACE+9)
    # Crop the real tray to check all four board holes and the USB opening together.
    usbtest=(back^block(36,56,-1,14,0,-32)).translate((0,32,0))
    assert len(gauge.decompose())==len(usbtest.decompose())==1
    write3mf(out/'Fit-test.3mf',{2:('M3 insert and sensor',mesh(gauge),0),3:('Micro USB and NodeMCU standoffs',mesh(usbtest),0)},[([2],107,128),([3],149,128)],kit)
    if art:
        accent=kit['material'][0].removesuffix(' PLA')
        bodies={2:('Wall tray - White',mesh(back),0),3:('Front - White',mesh(face),0),4:(f'Raised art - {accent}',mesh(relief),1)}
        write3mf(out/f'{kit["kit"]}.3mf',bodies,[([2],93,128),([3,4],163,128)],kit)
        write3mf(out/'Tray-only.3mf',{2:bodies[2]},[([2],128,128)],kit)
        # Build the union afresh. Manifold evaluates lazily, and the mesh depends on evaluation order.
        write3mf(out/'Face-height-change.3mf',{3:(f'{kit["name"]} - switch at {FACE:g} mm',mesh(face+relief),0)},[([3],128,128)],kit)
    else:
        mesh(face).export(out/'Blank-lid.stl')
        mesh(back).export(out/'Wall-tray.stl')
        bodies={2:('Wall tray - White',mesh(back),0),3:('Front - White',mesh(face),0)}
        write3mf(out/'Clover.3mf',bodies,[([2],93,128),([3],163,128)],kit)
        write3mf(out/'Blank-lid.3mf',{3:bodies[3]},[([3],128,128)],kit)

if __name__=='__main__':
    parser=ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--art',type=Path,help='lid art module; the kit is written to its folder')
    parser.add_argument('--out',type=Path,help='output folder (default: the art folder, or this folder)')
    args=parser.parse_args()
    art=load_art(args.art.resolve()) if args.art else None
    out=(args.out or (args.art.resolve().parent if args.art else HERE)).resolve()
    out.mkdir(parents=True,exist_ok=True)
    generate(art,out)
