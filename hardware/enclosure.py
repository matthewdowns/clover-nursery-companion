"""Clover. Parametric blank enclosure, dimensions in millimeters."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import numpy as np
import manifold3d as m
import trimesh as tm
from shapely import box, Polygon, get_parts
import lib3mf
OUT=Path(__file__).resolve().parent
TMP=OUT/'preview-meshes'
TMP.mkdir(exist_ok=True)
W,H,R=52,120,8
WALL,BASE,HEIGHT,FACE=2.6,3.2,34.4,2.6
SENSOR=(15.33,20.29,7)
WINDOW=(16,21)
SY=27
LEDS=((-16,26),(16,26))
# Front edge, height above the wall-facing surface. Size to the mating overmould.
USB_W,USB_H,USB_Z=10.4,5.6,9.8
PILOT,DEPTH,POST,CLEAR=4.1,7.0,9.6,3.5
SCREWS=[(i*20,j*54) for i in [-1,1] for j in [-1,1]]
M=m.Manifold
def rr(w,h,r,x=0,y=0):
    return box(x-w/2+r,y-h/2+r,x+w/2-r,y+h/2-r).buffer(r,quad_segs=16)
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
    # Continuous contact with the side and end walls at all four bosses.
    for y in [-44,-22]: a+=prism(rr(11,14,1.5,0,y),BASE-.1,BASE+3)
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
def write3mf(file,objects,layout):
    # Core 3MF. Mesh coordinates are plate-local. One body per part.
    model=['<?xml version="1.0" encoding="UTF-8"?>','<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
    '<metadata name="Title">Clover Nursery Companion</metadata><resources>',
    '<basematerials id="1"><base name="White PLA" displaycolor="#FFFFFF"/></basematerials>']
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
            model.append(f'<object id="{obj}" type="model" name="Front"><components>')
            model.extend(f'<component objectid="{k}"/>' for k in ids)
            model.append('</components></object>')
        builds.append(f'<item objectid="{obj}" transform="1 0 0 0 1 0 0 0 1 {x} {y} 0"/>')
        for k in ids:
            bounds=objects[k][1].bounds+[x,y,0]
            assert min(bounds[0][:2])>28 and max(bounds[1])<250 and bounds[0][2]>=0
    model+=['</resources><build>',*builds,'</build></model>']
    with ZipFile(OUT/file,'w',ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr('3D/3dmodel.model',''.join(model))
    wrapper=lib3mf.get_wrapper()
    test=wrapper.CreateModel()
    reader=test.QueryReader('3mf')
    reader.SetStrictModeActive(True)
    reader.ReadFromFile(str(OUT/file))
    print(file,'3MF warnings',reader.GetWarningCount())
    it=test.GetMeshObjects()
    while it.MoveNext():assert it.GetCurrentMeshObject().IsManifoldAndOriented()
def generate():
    back=tray()
    face=front()

    print('parts',len(back.decompose()),len(face.decompose()))
    assert len(back.decompose())==len(face.decompose())==1

    board=block(25.5,48.25,BASE+3.6,BASE+15.6,0,-56+48.25/2)
    sensor=block(15.33,20.29,HEIGHT,HEIGHT+7,0,SY)
    breakout=block(13.05,36.5,HEIGHT-1.39,HEIGHT,0,SY-4)
    # 0.3 mm per side. Chamfer the four corners of the sample plug.
    path=rr(USB_W-.6,USB_H-.6,.9,0,USB_Z)
    cable=prism(path,55.75,64).rotate((90,0,0))
    wallhead=cyl(9,BASE,BASE+4,0,50)
    assembled=back+face.translate((0,0,HEIGHT))
    leads=block(25.5,48.25,BASE+15.6,HEIGHT-.6,0,-56+48.25/2)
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
    for k,v in [('back',back),('panel',face),('board',board),('sensor',sensor),('pcb',breakout)]:
        t=mesh(v)
        print(k,t.extents.round(3),round(t.volume,1),len(t.faces))
        t.export(TMP/(k+'.stl'))
    import qrcode
    q=qrcode.QRCode(border=4,box_size=1,error_correction=qrcode.constants.ERROR_CORRECT_M)
    q.add_data('http://nursery-companion.local/')
    q.make(fit=True)
    (TMP/'qr.txt').write_text('\n'.join(''.join('1' if c else '0' for c in row) for row in q.get_matrix()))
    size=len(q.get_matrix())
    qrpath=''.join(f'M{x} {y}h1v1h-1z' for y,row in enumerate(q.get_matrix()) for x,on in enumerate(row) if on)
    (OUT/'Label-29mm.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="29mm" height="29mm" viewBox="0 0 {size} {size}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="{qrpath}"/></svg>')
    gauge=blank(38,28,3,FACE)-aperture(-7,0,FACE)-bore(CLEAR,12,7,FACE)
    gauge+=post(12,-6,FACE-.2,FACE+9)
    usbtest=blank(32,26,2,BASE).translate((0,-47,0))
    usbtest+=block(28,WALL,BASE-.1,USB_Z+USB_H/2+2.4,0,-60+WALL/2)
    usbtest+=prism(rr(11,14,1.5,0,-44),BASE-.1,BASE+3)
    usbtest=(usbtest-socket()).translate((0,47,0))
    assert len(gauge.decompose())==len(usbtest.decompose())==1
    write3mf('Fit-test.3mf',{2:('M3 insert and sensor',mesh(gauge),0),3:('Micro USB and board pad',mesh(usbtest),0)},[([2],107,128),([3],149,128)])
    mesh(face).export(OUT/'Blank-lid.stl')
    mesh(back).export(OUT/'Wall-tray.stl')
    bodies={2:('Wall tray - White',mesh(back),0),3:('Front - White',mesh(face),0)}
    write3mf('Clover.3mf',bodies,[([2],93,128),([3],163,128)])
    write3mf('Blank-lid.3mf',{3:bodies[3]},[([3],128,128)])
if __name__=='__main__':generate()
