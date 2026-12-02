"""Blender builder for the two-seat lacquer and cloisonné writing desk. Run with blender -b -P this.py -- output.glb."""
import bpy, math, random, sys
from pathlib import Path
from collections import defaultdict
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
rng=random.Random(6507)
def mat(name,rgb,metal=0,rough=.7,emit=0):
 m=bpy.data.materials.new(name);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*rgb,1);bs.inputs['Metallic'].default_value=metal;bs.inputs['Roughness'].default_value=rough
 if emit:bs.inputs['Emission Color'].default_value=(*rgb,1);bs.inputs['Emission Strength'].default_value=emit
 return m
wood=mat('MidnightLacquer',(.032,.023,.034),.18,.37);sandal=mat('Rosewood',(.125,.038,.026),.12,.44)
bronze=mat('AgedBronze',(.28,.155,.054),.63,.38);gold=mat('ChampagneGold',(.67,.405,.133),.52,.34)
river=mat('InkRiver',(.72,.78,.82),.08,.83);ink=mat('DeepCeladon',(.022,.068,.082),.16,.66)
jade=mat('MottledJade',(.032,.21,.21),.26,.33);paper=mat('UnbleachedSilk',(.75,.58,.32),.05,.78)
cinnabar=mat('CinnabarSilk',(.34,.042,.023),.07,.56);glow=mat('LanternPaper',(.98,.50,.15),.08,.35,1.8)
dark=mat('BrokenInkStone',(.012,.021,.028),0,.90)
groups=defaultdict(lambda:[[],[],[],[]]);pivots={}
def add(group,verts,faces,material):
 V,F,M,U=groups[group];base=len(V)
 V.extend(verts)
 for face in faces:F.append(tuple(base+i for i in face));M.append(material)
def octrect(x,z,w,d,bevel):
 u=w/2;v=d/2;b=min(bevel,u*.8,v*.8)
 return [(x+a,z+c) for a,c in [(-u+b,-v),(u-b,-v),(u,-v+b),(u,v-b),(u-b,v),(-u+b,v),(-u,v-b),(-u,-v+b)]]
def prism(poly,lo,hi,m,g='Desk'):
 n=len(poly);verts=[(x,h,z) for h in [lo,hi] for x,z in poly]
 faces=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
 add(g,verts,faces,m)
def slab(x,z,w,d,lo,hi,m,b=.12,g='Desk'):prism(octrect(x,z,w,d,b),lo,hi,m,g)
def disc(x,z,r,lo,hi,m,n=12,g='Desk'):
 prism([(x+r*math.cos(i*2*math.pi/n),z+r*math.sin(i*2*math.pi/n)) for i in range(n)],lo,hi,m,g)
def line(points,width,h,m,g='Desk'):
 for (x,z),(xx,zz) in zip(points,points[1:]):
  dx,dz=xx-x,zz-z;length=math.hypot(dx,dz)
  if length<.0001:continue
  a,b=-dz/length*width/2,dx/length*width/2
  prism([(x+a,z+b),(xx+a,zz+b),(xx-a,zz-b),(x-a,z-b)],h,h+.008,m,g)
def frame(x,z,w,d,b,width,h,m):
 poly=octrect(x,z,w,d,b);line(poly+[poly[0]],width,h,m)
# Silhouette and layered edge of the object.
slab(0,0,20.45,14.65,-.83,-.45,wood,.82);slab(0,0,20.55,14.72,-.52,-.42,bronze,.8)
slab(0,0,20.28,14.48,-.43,-.15,sandal,.75);slab(0,0,20.16,14.36,-.19,-.11,gold,.71)
slab(0,0,20.0,14.2,-.12,-.065,wood,.67)
slab(0,0,18.96,13.19,-.068,-.044,river,.42);frame(0,0,19.06,13.29,.48,.045,-.038,gold)
for x in [-8.1,8.1]:
 for z in [-5.6,5.6]:slab(x,z,1.65,1.5,-1.45,-.74,wood,.24);slab(x,z,1.72,1.54,-1.46,-1.39,bronze,.22)
# The eight playable bays are deliberately quiet. Open corners show where a card belongs.
for sign in [-1,1]:
 for x in [-4.35,-1.45,1.45,4.35]:
  z=sign*1.9;w,d=2.2,2.88;slab(x,z,w,d,-.045,-.023,ink,.12)
  frame(x,z,w,d,.13,.025,-.021,bronze)
  for a in [-1,1]:
   for b in [-1,1]:
    x0=x+a*(w/2-.08);z0=z+b*(d/2-.08)
    line([(x0-a*.30,z0),(x0-a*.06,z0),(x0,z0-b*.06),(x0,z0-b*.30)],.03,-.006,gold)
  frame(x,z,.32,.32,.14,.019,-.017,jade)
 for x in [-7.7,7.7]:
  slab(x,sign*3.8,2.35,3.0,-.045,-.016,wood,.22);frame(x,sign*3.8,2.35,3,.22,.048,-.012,bronze)
 # perimeter border tiles come loose individually during play
 seat='player' if sign==1 else 'enemy'
 for i in range(15):
  x=(i-7)*1.17;z=sign*(6.79+rng.uniform(-.025,.025));g=f'Fragment_{seat}_{i:02}'
  pivots[g]=(x,0,z)
  shaped=[(x-.56,z-.19),(x-.30,z-.29),(x+.48,z-.26),(x+.57,z+.12),(x+.39,z+.27),(x-.50,z+.22)]
  prism(shaped,-.093,.017,bronze if i%3==0 else wood,g)
  line([(x-.32,z),(x-.10,z),(x,z-.08),(x+.10,z),(x+.32,z)],.023,.022,gold,g)
 # Actual jagged splinters sweep in from each edge; stages shown independently for each seat.
 for i in range(8):
  x=(-1 if i%2 else 1)*(3.4+(i//2)*1.05);z=6.55;g=f'Fissure_{seat}_{i:02}';pts=[(x,sign*z)]
  for j in range(5):
   x+=rng.uniform(-.46,.46);z-=rng.uniform(.26,.49);pts.append((x,sign*z))
  for j in range(len(pts)-1):line(pts[j:j+2],.085-j*.012,.025,dark,g)
  line([pts[2],(pts[2][0]+.41,pts[2][1]-sign*.38),(pts[2][0]+.48,pts[2][1]-sign*.76)],.035,.025,dark,g)
 for a in [-1,1]:
  x,z=8.85*a,5.88*sign
  # Octagonal lantern with visible roof, brass posts and amber paper.
  disc(x,z,.59,-.045,.12,bronze,8);disc(x,z,.46,.12,.23,wood,8)
  lamp=f'Lamp_{seat}_'+('L' if a<0 else 'R')
  pivots[lamp]=(x,.22,z)
  disc(x,z,.35,.24,.96,glow,8,lamp)
  for q in range(8):
   t=q*math.pi/4;disc(x+.36*math.cos(t),z+.36*math.sin(t),.025,.22,1,bronze,5,lamp)
  for r,lo,hi,material in [(.45,.94,1.0,gold),(.54,1,1.06,wood),(.43,1.06,1.13,bronze),(.32,1.13,1.19,wood),(.12,1.19,1.29,gold)]:
   disc(x,z,r,lo,hi,material,8,lamp)
  # Carved cloud scroll and pin accents at each shoulder.
  pts=[(a*(8.1+.58*math.cos(t/15*math.pi*1.7)),sign*(1.18+.32*math.sin(t/15*math.pi*1.7))) for t in range(16)]
  line(pts,.038,-.033,gold)
  x,z=a*8.31,sign*1.78;g=f'Jade_{seat}_'+('L' if a<0 else 'R');pivots[g]=(x,0,z)
  disc(x,z,.41,-.04,.08,bronze,12);disc(x,z,.33,.08,.21,jade,10,g);disc(x,z,.23,.21,.31,jade,10,g)
  disc(x,z,.11,.31,.36,gold,8,g)
line([(-6.15,0),(-.55,0)],.025,-.023,bronze);line([(.55,0),(6.15,0)],.025,-.023,bronze)
prism([(0,-.21),(.27,0),(0,.21),(-.27,0)],-.03,-.012,cinnabar)
# Emit local UVs once for the brush painting; dynamic groups retain proper pivot points.
for name,(verts,faces,materials,_) in groups.items():
 px,py,pz=pivots.get(name,(0,0,0));mesh=bpy.data.meshes.new(name)
 mesh.from_pydata([(x-px,-(z-pz),y-py) for x,y,z in verts],[],faces);mesh.update()
 ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);ob.location=(px,-pz,py)
 slots=list(dict.fromkeys(materials))
 for material in slots:mesh.materials.append(material)
 uv=mesh.uv_layers.new(name='Paint UV')
 for poly,material in zip(mesh.polygons,materials):
  poly.material_index=slots.index(material)
  for li in poly.loop_indices:
   x,y,z=verts[mesh.loops[li].vertex_index];uv.data[li].uv=(x/19.0+.5,.5-z/13.2)
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_yup=True,export_texcoords=True,export_materials='EXPORT')
print('Exported',len(groups),'named groups to',out)
