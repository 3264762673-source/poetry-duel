"""Poemfight 6.0.1 / Qu Shui Shi Yan table.
Run: blender --background --factory-startup --python build_table.py
Blender XYZ -> glTF X,Z,-Y; glTF/tabletop height = 0.
All visible materials use portable Principled PBR parameters, no texture files.
"""
import bpy, math, os, json, random
from mathutils import Vector
from pathlib import Path

OUT = Path(__file__).resolve().parent
random.seed(601)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for data in list(bpy.data.materials): bpy.data.materials.remove(data)
scene = bpy.context.scene
MODEL = bpy.data.collections.new('POEMFIGHT_6_0_1_TABLE')
scene.collection.children.link(MODEL)
STUDIO = bpy.data.collections.new('PREVIEW_STUDIO_NOT_EXPORTED')
scene.collection.children.link(STUDIO)

def material(name, color, metallic=0, rough=.65, emission=None):
    m=bpy.data.materials.new(name); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Metallic'].default_value=metallic
    p.inputs['Roughness'].default_value=rough
    if emission:
        p.inputs['Emission Color'].default_value=(*color,1)
        p.inputs['Emission Strength'].default_value=emission
    m.diffuse_color=(*color,1)
    return m

ink=material('Stone / deep ink jade',(.036,.095,.081),.15,.76)
stone=material('Stone / grey celadon',(.19,.245,.222),.04,.8)
stone2=material('Stone / weathered celadon',(.25,.285,.237),.03,.82)
dark=material('Timber / smoked walnut',(.075,.038,.023),.05,.66)
wood=material('Timber / warm end grain',(.24,.116,.042),.02,.73)
gold=material('Metal / antique brass',(.55,.33,.09),.78,.36)
gold_dark=material('Metal / aged bronze',(.21,.13,.055),.8,.46)
jade=material('Jade / pale green',(.28,.55,.43),.18,.27)
water=material('Canal / turquoise water',(.023,.225,.205),.42,.2)
paper=material('Scroll / unbleached paper',(.56,.45,.26),.0,.83)
lamp=material('Lantern / warm amber glass',(1,.47,.1),.15,.3,2.5)
black=material('Ink / charcoal',(.018,.027,.025),.05,.86)

def link(obj, name, mat, collection=MODEL):
    obj.name=name
    for c in list(obj.users_collection): c.objects.unlink(obj)
    collection.objects.link(obj)
    if mat: obj.data.materials.append(mat)
    return obj

def bevel(obj, width=.05, segments=2):
    mod=obj.modifiers.new('Small crafted edge chamfer','BEVEL')
    mod.width=width; mod.segments=segments
    mod=obj.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
    return obj

def box(name, loc, scale, mat, bev=.03):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=link(bpy.context.object,name,mat); o.dimensions=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bev: bevel(o,bev)
    return o

def cyl(name,loc,r,depth,mat,vertices=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=depth,location=loc)
    o=link(bpy.context.object,name,mat); bevel(o,min(depth*.15,.035),2)
    return o

def torus(name,loc,major,minor,mat):
    bpy.ops.mesh.primitive_torus_add(major_radius=major,minor_radius=minor,
        major_segments=40,minor_segments=8,location=loc)
    return link(bpy.context.object,name,mat)

def beam(name,a,b,width,mat):
    d=Vector(b)-Vector(a); o=box(name,(Vector(a)+Vector(b))*.5,(width,width,d.length),mat,width*.2)
    o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); return o

def line(name,points,mat,width=.012):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=width;c.bevel_resolution=1;c.resolution_u=1
    s=c.splines.new('POLY');s.points.add(len(points)-1)
    for p,v in zip(s.points,points): p.co=(*v,1)
    o=bpy.data.objects.new(name,c);MODEL.objects.link(o);c.materials.append(mat)
    return o

# A tangible, stepped table. Every playable slab has its upper face at Z=0.
box('Foundation / lower floating stone slab',(0,0,-.85),(20,15,.52),ink,.16)
box('Foundation / walnut structural frame',(0,0,-.48),(19.78,14.78,.34),dark,.08)
box('Foundation / upper celadon rim',(0,0,-.2),(19.62,14.62,.25),stone,.055)
for side in [-1,1]:
    box(f'Play surface / half {side}',(0,side*3.55,-.185),(17.9,6.5,.3),ink,.028)
    for idx,x in enumerate([-4.35,-1.45,1.45,4.35]):
        y=side*1.9
        box(f'Recitation slot {side} {idx+1} / bronze surround',(x,y,-.079),(2.46,3.13,.13),gold_dark,.055)
        box(f'Recitation slot {side} {idx+1} / flush stone',(x,y,-.027),(2.34,3.01,.054),stone if idx%2 else stone2,.025)
        # Fine corner carving stays outside the 1.95 x 2.7 card footprint.
        for sx in [-1,1]:
            for sy in [-1,1]:
                xx=x+sx*1.1; yy=y+sy*1.42
                line(f'Slot corner filigree {side} {idx+1} {sx} {sy}',[(xx-sx*.24,yy,.005),(xx,yy,.005),(xx,yy-sy*.24,.005)],gold,.01)
        # Small slot identification tally outside the playable card rectangle.
        for k in range(idx+1):
            box(f'Slot tally {side} {idx+1} {k}',(x+(k-idx*.5)*.11,y+side*1.46,.006),(.027,.10,.014),gold,.005)
    # Hand shelf is kept clear to allow variable hand counts and fan placement.
    box(f'Hand mat {side}',(0,side*5.42,-.02),(12.75,2.25,.04),dark,.025)
    for yy in [side*4.30,side*6.54]:
        box(f'Hand mat brass seam {side} {yy}',(0,yy,.006),(12.75,.027,.012),gold_dark,.003)
    for x in [-7.7,7.7]:
        box(f'Pile plinth {side} {x}',(x,side*3.8,-.04),(2.48,3.2,.14),dark,.055)
        box(f'Pile plinth frame {side} {x}',(x,side*3.8,.022),(2.37,3.1,.018),gold_dark,.02)
        box(f'Pile landing surface {side} {x}',(x,side*3.8,.034),(2.24,2.97,.016),stone,.02)
        # Distinct pile symbol, visible when the pile is empty.
        if x*side>0:
            for k in range(3): box(f'Deck emblem {side} {k}',(x+(k-1)*.14,side*3.8,.047+k*.002),(.64,.94,.006),gold_dark,.03)
        else:
            torus(f'Discard emblem {side}',(x,side*3.8,.05),.4,.025,gold_dark)
            box(f'Discard emblem stroke {side}',(x,side*3.8,.051),(.45,.045,.01),gold_dark,.01)

# Curved watercourse occupies only the central neutral band.
xs=[-8.86+i*17.72/72 for i in range(73)]
def wave(x): return .10*math.sin(x*.9)
verts=[(x,wave(x)+sign*.235,-.084) for x in xs for sign in [-1,1]]
faces=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(xs)-1)]
mesh=bpy.data.meshes.new('Watercourse surface mesh'); mesh.from_pydata(verts,[],faces);mesh.materials.append(water)
o=bpy.data.objects.new('Qu Shui / continuous turquoise central channel',mesh); MODEL.objects.link(o)
for sign in [-1,1]: line(f'Qu Shui / brass river bank {sign}',[(x,wave(x)+sign*.29,-.046) for x in xs],gold,.034)
for x in [-8,8]:
    cyl(f'Qu Shui / jade basin {x}',(x,0,-.045),.72,.11,jade,48)
    cyl(f'Qu Shui / basin water {x}',(x,0,.016),.61,.014,water,48)
    torus(f'Qu Shui / polished basin rim {x}',(x,0,.012),.66,.043,gold)
    # A small ceremonial cup set clear of slots.
    cyl(f'Qu Shui / floating cup {x}',(x+.18,0,.08),.16,.12,gold,20)
    cyl(f'Qu Shui / dark tea {x}',(x+.18,0,.145),.135,.01,black,20)
for x in [-2.8,0,3.1]:
    torus(f'Qu Shui / quiet ripple {x}',(x,wave(x),-.075),.1,.006,jade)

# Edge joinery, corner feet and brass corner caps.
for sx in [-1,1]:
    for sy in [-1,1]:
        x=sx*8.35;y=sy*5.75
        box(f'Leg {sx} {sy} / stone foot',(x,y,-2.2),(1.52,1.52,.34),stone,.08)
        box(f'Leg {sx} {sy} / tapered-look timber',(x,y,-1.54),(1.04,1.04,1.22),dark,.065)
        box(f'Leg {sx} {sy} / lower brass collar',(x,y,-1.92),(1.12,1.12,.13),gold_dark,.025)
        beam(f'Joinery brace {sx} {sy}',(x,y,-1.68),(x-sx*1.3,y,-.72),.25,wood)
        box(f'Corner fitting {sx} {sy}',(sx*9.39,sy*6.91,-.012),(.7,.45,.07),gold,.04)
for y in [-7.23,7.23]:
    box(f'Outer brass edge / {y}',(0,y,-.01),(18.9,.075,.09),gold_dark,.016)
    for x in range(-8,9,2):
        # Simple repeating cloud-key motif made from durable geometry.
        line(f'Border key motif {y} {x}',[(x-.30,y,-.002),(x-.30,y-.15*math.copysign(1,y),-.002),(x+.23,y-.15*math.copysign(1,y),-.002),(x+.23,y-.28*math.copysign(1,y),-.002)],gold,.012)
for x in [-9.55,9.55]: box(f'Outer side brass edge {x}',(x,0,-.014),(.08,13.6,.09),gold_dark,.016)

# Four compact lanterns frame the stage without obscuring any card slot.
for sx in [-1,1]:
    for sy in [-1,1]:
        x=sx*9.05; y=sy*6.25
        box(f'Lantern {sx} {sy} / footing',(x,y,.10),(.73,.73,.25),stone,.06)
        cyl(f'Lantern {sx} {sy} / pedestal',(x,y,.34),.19,.36,gold_dark,12)
        box(f'Lantern {sx} {sy} / lower ledge',(x,y,.58),(.69,.69,.12),dark,.045)
        box(f'Lantern {sx} {sy} / illuminated paper',(x,y,.95),(.43,.43,.67),lamp,.025)
        for dx in [-.26,.26]:
            for dy in [-.26,.26]: box(f'Lantern {sx} {sy} / corner mullion {dx} {dy}',(x+dx,y+dy,.94),(.055,.055,.71),gold_dark,.008)
        box(f'Lantern {sx} {sy} / crown',(x,y,1.32),(.69,.69,.12),dark,.04)
        bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=.57,radius2=.09,depth=.30,location=(x,y,1.53),rotation=(0,0,math.pi/4))
        link(bpy.context.object,f'Lantern {sx} {sy} / pavilion roof',gold_dark)
        cyl(f'Lantern {sx} {sy} / roof finial',(x,y,1.73),.055,.17,gold,12)

# Scholar's scroll and bamboo rods sit on the far outside margins.
for side in [-1,1]:
    x=side*7.68; y=-side*6.25
    scroll=box(f'Scholar scroll {side} / paper',(x,y,.11),(1.55,.64,.04),paper,.012)
    for dx in [-.77,.77]:
        r=cyl(f'Scholar scroll {side} / roll {dx}',(x+dx,y,.16),.095,.92,wood,16); r.rotation_euler.x=math.pi/2
    for k in range(6): box(f'Scholar scroll {side} / inscription line {k}',(x-.52+k*.2,y,.136),(.027,.34,.009),black,.002)
    for k in range(2):
        b=cyl(f'Bamboo brush {side} {k}',(side*9.06,-side*(2.1+k*.36),.08),.035,1.03,wood,10)
        b.rotation_euler.x=math.pi/2

exec(compile((OUT/'refine_courtyard.py').read_text(encoding='utf-8'), 'refine_courtyard.py', 'exec'))

# Preview-only cyclorama, camera and studio lights.
ground=box('Preview ground',(0,0,-2.5),(200,200,.1),black,0)
MODEL.objects.unlink(ground); STUDIO.objects.link(ground)
bpy.ops.object.camera_add(location=(15.8,-22.8,23.7))
cam=link(bpy.context.object,'Preview camera / three-quarter overview',None,STUDIO)
cam.rotation_euler=(Vector((0,0,-.12))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=29.2;scene.camera=cam
def light(name,loc,power,size,color):
    bpy.ops.object.light_add(type='AREA',location=loc)
    o=link(bpy.context.object,name,None,STUDIO);o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.data.color=color
    o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler()
light('Preview / warm key',(-8,-9,18),2900,12,(1,.81,.59))
light('Preview / cool fill',(8,7,12),2400,10,(.49,.8,1))
light('Preview / soft front',(3,-12,8),1600,8,(1,.91,.73))
scene.world.color=(.15,.15,.15)
scene.render.engine='CYCLES';scene.cycles.samples=40
scene.cycles.use_denoising=True
scene.render.resolution_x=1600;scene.render.resolution_y=1200;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.render.film_transparent=False
scene['project']='Poemfight 6.0.1 / Qu Shui Shi Yan'
scene['coordinates']='Blender (x,y,z) -> glTF (x,z,-y). Tabletop glTF y=0. Player towards glTF +z.'
scene['slotCentersThreeJS']=json.dumps([[x,0,s*1.9] for s in [-1,1] for x in [-4.35,-1.45,1.45,4.35]])
scene['license']='Original procedural geometry for this project. No external textures.'

bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'poemfight-table-6.0.1.blend'))
# Export only table geometry; model uses glTF y-up and packed materials.
bpy.ops.object.select_all(action='DESELECT')
for o in MODEL.objects: o.select_set(True)
bpy.context.view_layer.objects.active=next(iter(MODEL.objects))
bpy.ops.export_scene.gltf(filepath=str(OUT/'poemfight-table-6.0.1.glb'),export_format='GLB',
    use_selection=True,export_apply=True,export_yup=True,export_cameras=False,export_lights=False,
    export_materials='EXPORT',export_extras=True)
scene.render.filepath=str(OUT/'poemfight-table-6.0.1-preview.png')
bpy.ops.render.render(write_still=True)
# Save preview render output location and a second top view for placement review.
cam.location=(0,-9,25)
cam.rotation_euler=(Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.ortho_scale=23.7
scene.render.filepath=str(OUT/'poemfight-table-6.0.1-layout.png')
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'poemfight-table-6.0.1.blend'))
info={'version':'6.0.1','blenderVersion':bpy.app.version_string,'objects':len(MODEL.objects),
      'tableBoundsThreeJS':{'x':[-10,10],'y':[-2.47,1.815],'z':[-7.5,7.5]},
      'tabletopHeight':0,'cardSize':[1.95,2.7],'slotX':[-4.35,-1.45,1.45,4.35],
      'slotZ':[-1.9,1.9],'handZ':[-5.8,5.8],'pileXZ':[[-7.7,-3.8],[7.7,-3.8],[-7.7,3.8],[7.7,3.8]],
      'model':'poemfight-table-6.0.1.glb','source':'poemfight-table-6.0.1.blend','proceduralSource':'build_table.py',
      'materials':'Portable PBR, no external texture references','previewOnlyCollection':'PREVIEW_STUDIO_NOT_EXPORTED'}
(OUT/'model-info.json').write_text(json.dumps(info,ensure_ascii=False,indent=2),encoding='utf-8')
print('POEMFIGHT_TABLE_COMPLETE '+json.dumps(info))


