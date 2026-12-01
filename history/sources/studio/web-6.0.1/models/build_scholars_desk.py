"""6.0.1 revision 3: a regular scholar's desk; dynamic cards remain in Three.js."""
import bpy, math, random, numpy as np, json
from pathlib import Path
from mathutils import Vector
OUT=Path(__file__).resolve().parent
random.seed(60103)
bpy.ops.wm.open_mainfile(filepath=str(OUT/'poemfight-table-6.0.1.blend'))
scene=bpy.context.scene;MODEL=bpy.data.collections['POEMFIGHT_6_0_1_TABLE']
def mat(name,color,metal=0,rough=.6):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough;return m
wood=mat('Desk / rosewood grain',(.18,.065,.025),.05,.42)
edge=mat('Desk / polished dark endgrain',(.055,.022,.012),.12,.34)
brass=mat('Desk / aged brass inlay',(.48,.30,.10),.73,.36)
ivory=mat('Desk / linen writing mat',(.37,.36,.23),0,.86)
inkstone=mat('Desk / carved black inkstone',(.016,.022,.021),.12,.31)
paper=mat('Desk / folded rice paper',(.61,.53,.34),0,.83)
def box(name,loc,size,material,bevel=.02):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 for c in list(o.users_collection):c.objects.unlink(o)
 MODEL.objects.link(o);o.data.materials.append(material)
 if bevel:m=o.modifiers.new('Crafted edge','BEVEL');m.width=bevel;m.segments=3;o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return o
def line(name,pts,material,width=.014):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=width;c.bevel_resolution=2;s=c.splines.new('POLY');s.points.add(len(pts)-1)
 for p,v in zip(s.points,pts):p.co=(*v,1)
 o=bpy.data.objects.new(name,c);MODEL.objects.link(o);c.materials.append(material);return o
def cylinder(name,loc,r,depth,material):
 bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=r,depth=depth,location=loc);o=bpy.context.object;o.name=name
 for c in list(o.users_collection):c.objects.unlink(o)
 MODEL.objects.link(o);o.data.materials.append(material);return o

# Remove conflicting courtyard platework from the working surface only.
prefixes=('Recitation slot','Slot corner','Slot tally','Engraved seal','Seal radial','Weathering /','Play surface','Qu Shui / continuous','Qu Shui / brass river bank','Qu Shui / quiet ripple','Hand mat','Walkway / stone')
for o in list(MODEL.objects):
 if o.name.startswith(prefixes):bpy.data.objects.remove(o,do_unlink=True)

# Baked long-grain rosewood albedo; an embedded image is portable to glTF.
n=1024;yy,xx=np.mgrid[0:n,0:n]/n;rng=np.random.default_rng(60103)
warp=yy+np.sin(xx*7+yy*9)*.024+np.sin(xx*19+yy*14)*.007
grain=.54+.024*np.sin(warp*570)+.018*np.sin(warp*1280)+.023*np.sin(xx*11+yy*8)+rng.normal(0,.012,(n,n))
grain-=.08*np.exp(-((yy-.45-np.sin(xx*3)*.02)/.008)**2)
rgba=np.ones((n,n,4),np.float32)
for i,f in enumerate([.49,.24,.105]):rgba[:,:,i]=np.clip(grain*f,0,1)
img=bpy.data.images.new('Rosewood / packed straight grain',width=n,height=n);img.pixels.foreach_set(rgba.ravel());img.pack();nodes=wood.node_tree.nodes;t=nodes.new('ShaderNodeTexImage');t.image=img;wood.node_tree.links.new(t.outputs['Color'],nodes.get('Principled BSDF').inputs['Base Color'])

# Embedded woven silk albedo: visible fibres and a restrained jade colour.
weave=.76+.045*np.sin(xx*n*math.pi)+.035*np.sin(yy*n*math.pi)+rng.normal(0,.025,(n,n))
for i,f in enumerate([.20,.25,.19]):rgba[:,:,i]=np.clip(weave*f,0,1)
silk=bpy.data.images.new('Jade linen / packed woven fibres',width=n,height=n);silk.pixels.foreach_set(rgba.ravel());silk.pack()
nodes=ivory.node_tree.nodes;t=nodes.new('ShaderNodeTexImage');t.image=silk;ivory.node_tree.links.new(t.outputs['Color'],nodes.get('Principled BSDF').inputs['Base Color'])
box('Writing desk / solid central top',(0,0,-.18),(13.2,8.5,.32),wood,.065)
box('Writing desk / lower moulded apron',(0,0,-.43),(13.45,8.65,.18),edge,.055)
for x in [-6.54,6.54]:
 box('Writing desk / breadboard end',(x,0,-.016),(.16,8.4,.14),edge,.025)
 for y in [-3.2,0,3.2]:box('Writing desk / visible mortise key',(x,y,.062),(.13,.27,.018),brass,.01)
for y in [-4.15,4.15]:
 box('Writing desk / rounded lip',(0,y,.006),(13.05,.15,.15),edge,.045)
 # Traditional meander border along both ends.
 for j in range(22):
  x=-6.15+j*.56
  line('Desk / continuous fret inlay',[(x,y,.085),(x,y-.1,.085),(x+.38,y-.1,.085),(x+.38,y+.1,.085),(x+.17,y+.1,.085),(x+.17,y,.085)],brass,.009)
 # Carved apron openwork below the lip.
 for j in range(16):
  x=-6+j*.8
  line('Desk / apron openwork',[(x,y,-.49),(x,y,-.89),(x+.58,y,-.89),(x+.58,y,-.63),(x+.29,y,-.63),(x+.29,y,-.78)],wood,.055)

# All eight rectangles have identical dimensions and a shared alignment grid.
for sy in [-1,1]:
 for i,x in enumerate([-4.35,-1.45,1.45,4.35]):
  y=sy*1.9
  box(f'Writing slot {sy} {i+1} / frame',(x,y,-.001),(2.53,3.15,.105),edge,.024)
  box(f'Writing slot {sy} {i+1} / brass reveal',(x,y,.034),(2.42,3.04,.045),brass,.015)
  box(f'Writing slot {sy} {i+1} / writing cloth',(x,y,.061),(2.34,2.96,.024),ivory,.012)
  # Double fine straight rule, as on a scholar's writing board.
  for d in [.0,.035]:
   w=1.12-d;h=1.42-d
   line('Writing slot / rectilinear border',[(x-w,y-h,.076),(x+w,y-h,.076),(x+w,y+h,.076),(x-w,y+h,.076),(x-w,y-h,.076)],brass,.004)
  for k in range(i+1):box('Writing slot / brass index',(x+(k-i/2)*.10,y+sy*1.34,.08),(.018,.09,.009),brass,.002)
  for cx in [-1,1]:
   for cy in [-1,1]:
    # Four actual raised, right-angle brass corners, outside the card footprint.
    line('Writing slot / corner key',[(x+cx*1.08,y+cy*1.20,.083),(x+cx*1.08,y+cy*1.36,.083),(x+cx*.87,y+cy*1.36,.083),(x+cx*.87,y+cy*1.27,.083),(x+cx*.99,y+cy*1.27,.083)],brass,.012)
 # Symmetric hand-side writing ledge with tiny joints, away from cards.
 box('Desk / fore-edge ledge',(0,sy*5.46,-.032),(12.7,2.25,.15),wood,.045)
for x in [-6.05,6.05]:
 for y in [-3.65,3.65]:
  box('Desk / square leg',(x,y,-1.22),(.4,.4,1.8),wood,.035)
  box('Desk / brass foot',(x,y,-2.08),(.43,.43,.19),brass,.02)
for y in [-3.65,3.65]:box('Desk / stretcher',(0,y,-1.58),(12.2,.15,.19),wood,.023)

# Narrow central divider: flush black lacquer and evenly spaced inlaid bosses.
box('Desk / central lacquer divider',(0,0,.018),(12.95,.35,.075),edge,.018)
for x in np.arange(-6,6.1,.38):box('Desk / divider inlay',(float(x),0,.062),(.15,.035,.009),brass,.004)

# A compact scholar's set sits at the sides, outside card and pile footprints.
for side in [-1,1]:
 x=side*7.25;y=-side*.75
 box('Scholar set / inkstone tray',(x,y,.035),(1.30,.88,.14),edge,.06)
 box('Scholar set / inkstone',(x,y,.13),(1.02,.64,.14),inkstone,.10)
 box('Scholar set / ink well',(x+.23,y,.208),(.28,.37,.009),brass,.045)
 box('Scholar set / ink stick',(x-.26,y,.24),(.12,.42,.09),inkstone,.018)
 holder=cylinder('Scholar set / brush pot',(side*7.3,side*.65,.25),.24,.48,wood)
 cylinder('Scholar set / pot mouth',(side*7.3,side*.65,.498),.20,.008,inkstone)
 for j in range(4):
  bx=side*7.3+(j-1.5)*.08;by=side*.65+random.uniform(-.06,.06)
  pen=cylinder('Scholar set / bamboo brush',(bx,by,.73),.018,.76,brass);pen.rotation_euler.y=(j-1.5)*.08
  bpy.ops.mesh.primitive_cone_add(vertices=16,radius1=.026,radius2=.003,depth=.15,location=(bx,by,1.18));o=bpy.context.object;o.name='Scholar set / tapered brush hairs'
  for c in list(o.users_collection):c.objects.unlink(o)
  MODEL.objects.link(o);o.data.materials.append(inkstone)
 for j in range(5):box('Scholar set / stacked manuscript',(side*7.2,-side*1.75,.04+j*.013),(1.2,.7,.01),paper,.008)

scene['artRevision']='6.0.1 revision 3 / regular scholars desk'
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'scholars-desk-6.0.1.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in MODEL.objects:o.select_set(True)
bpy.context.view_layer.objects.active=next(iter(MODEL.objects))
bpy.ops.export_scene.gltf(filepath=str(OUT/'scholars-desk-6.0.1.glb'),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_cameras=False,export_lights=False,export_extras=True)
cam=scene.camera;cam.location=(12,-19,25);cam.rotation_euler=(Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=29
scene.render.filepath=str(OUT/'scholars-desk-preview.png');bpy.ops.render.render(write_still=True)
print('SCHOLAR_DESK_COMPLETE',len(MODEL.objects))

