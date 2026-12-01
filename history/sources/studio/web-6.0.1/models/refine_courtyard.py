"""Runs inside build_table.py: sculpted courtyard and embedded surface maps."""
import numpy as np

def textured(mat, palette, seed):
    rng=np.random.default_rng(seed); n=768
    yy,xx=np.mgrid[0:n,0:n]/n
    broad=(np.sin(xx*19+np.sin(yy*13)*2)+np.cos(yy*27+np.sin(xx*11)*3))*.10
    grains=rng.normal(0,.048,(n,n))
    vein=np.maximum(0,1-np.abs(np.sin(xx*31+yy*18+np.sin(yy*34)*.9))*19)*.15
    value=np.clip(.63+broad+grains-vein,.17,.94)
    rgba=np.ones((n,n,4),dtype=np.float32)
    for channel in range(3):rgba[:,:,channel]=value*palette[channel]
    img=bpy.data.images.new(mat.name+' / baked mineral albedo',width=n,height=n)
    img.pixels.foreach_set(rgba.ravel());img.pack()
    nodes=mat.node_tree.nodes; links=mat.node_tree.links; p=nodes.get('Principled BSDF')
    t=nodes.new('ShaderNodeTexImage');t.image=img;links.new(t.outputs['Color'],p.inputs['Base Color'])
    # A fine-grain tangent-space normal texture survives glTF export.
    h=value; gy,gx=np.gradient(h);normal=np.dstack((-gx*.6,-gy*.6,np.ones_like(h)));normal/=np.linalg.norm(normal,axis=2,keepdims=True)
    rgba[:,:,:3]=normal*.5+.5
    ni=bpy.data.images.new(mat.name+' / mineral micro normal',width=n,height=n);ni.colorspace_settings.name='Non-Color';ni.pixels.foreach_set(rgba.ravel());ni.pack()
    nt=nodes.new('ShaderNodeTexImage');nt.image=ni;nm=nodes.new('ShaderNodeNormalMap');links.new(nt.outputs['Color'],nm.inputs['Color']);links.new(nm.outputs['Normal'],p.inputs['Normal'])

textured(ink,(.18,.30,.25),601)
textured(stone,(.58,.58,.47),602)
textured(stone2,(.44,.50,.40),603)
textured(dark,(.21,.105,.043),604)
rockmat=material('Cliff / fractured blue limestone',(.12,.18,.17),.04,.93)
textured(rockmat,(.35,.41,.37),605)
moss=material('Garden / velvet moss',(.072,.135,.038),0,.96)
leaf=material('Garden / bamboo leaves',(.035,.14,.071),0,.75)
stalk=material('Garden / bamboo stems',(.11,.24,.10),.05,.58)
petal=material('Garden / fallen amber leaves',(.42,.18,.035),0,.84)

# Segmented, raised courtyard paving; clear spatial hierarchy around the card slots.
for side in [-1,1]:
    for x in np.arange(-8.5,9,1.05):
        for band in [3.85,6.96]:
            box(f'Walkway / stone {side} {x:.2f} {band}',(float(x),side*band,-.001),(.98,.49,.07),stone if random.random()<.65 else stone2,.032)
    for y in np.arange(-6.4,6.5,1.03):
        box(f'Border pavement {side} {y:.2f}',(side*9.52,float(y),.018),(.68,.94,.14),stone,.045)
    # Monumental edges with interlocking blocks and stepped masonry.
    for i,x in enumerate(np.arange(-10,10.1,1.1)):
        box(f'Courtyard outer stair / {side} {i}',(float(x),side*7.9,-.47),(1.03,.86,.34),stone2 if i%3 else rockmat,.075)
        box(f'Courtyard lower stair / {side} {i}',(float(x),side*8.5,-.87),(1.05,.65,.31),rockmat,.065)
    for i,y in enumerate(np.arange(-7.7,7.8,1.05)):
        box(f'Side ashlar / {side} {i}',(side*10.12,float(y),-.34),(.73,.98,.65),stone2,.06)
    for x in [-4.35,-1.45,1.45,4.35]:
        # Concentric octagonal bronze engraving and eight radial inlays.
        for radius in [.59,.71,.86]:
            points=[(x+radius*math.cos(a),side*1.9+radius*math.sin(a),.012) for a in np.linspace(0,2*math.pi,9)]
            line(f'Engraved seal {side} {x} {radius}',points,gold_dark,.010)
        for angle in np.linspace(0,2*math.pi,8,endpoint=False):
            a=float(angle);line('Seal radial ornament',[(x+.74*math.cos(a),side*1.9+.74*math.sin(a),.014),(x+.83*math.cos(a),side*1.9+.83*math.sin(a),.014)],gold,.013)
        # A winding crack is geometry, not a drawn fake table.
        line('Weathering / inlaid hairline',[(x-.9,side*1.9+.98,.01),(x-.74,side*1.9+.8,.01),(x-.79,side*1.9+.62,.01)],gold_dark,.007)

def boulder(name,loc,scale,mat):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=loc)
    o=link(bpy.context.object,name,mat);o.scale=scale
    for v in o.data.vertices:v.co*=random.uniform(.87,1.11)
    o.rotation_euler=(random.random()*.4,random.random()*.4,random.random()*6.28)
    return o

# Rock garden outside the playable plane, with moss islands and bamboo silhouettes.
for side in [-1,1]:
    for i in range(21):
        y=random.uniform(-8,8);x=side*random.uniform(10.6,11.8)
        boulder(f'Garden limestone outcrop {side} {i}',(x,y,-.70),(random.uniform(.35,.85),random.uniform(.35,.95),random.uniform(.35,.9)),rockmat)
        if i%2==0:boulder(f'Moss cushion {side} {i}',(x,y,-.08),(.4,.54,.13),moss)
    for sy in [-1,1]:
        for j in range(6):
            x=side*random.uniform(10.45,11.3); y=sy*random.uniform(5.2,7.7);height=random.uniform(1.1,2.9)
            cyl(f'Bamboo grove / stem {side} {sy} {j}',(x,y,height*.5-.35),.035,height,stalk,8)
            for z in np.arange(.1,height-.35,.34):
                torus('Bamboo node',(x,y,float(z)),.04,.011,jade)
                if random.random()<.4:continue
                end=(x+random.uniform(-.6,.6),y+random.uniform(-.6,.6),float(z)+.25)
                beam('Bamboo branch',(x,y,float(z)),end,.016,stalk)
                for k in range(3):
                    dx=random.uniform(-.35,.35);dy=random.uniform(-.35,.35)
                    mesh=bpy.data.meshes.new('Lanceolate leaf');mesh.from_pydata([end,(end[0]+dx*.5+.06,end[1]+dy*.5,end[2]-.035),(end[0]+dx,end[1]+dy,end[2]-.14),(end[0]+dx*.5-.06,end[1]+dy*.5,end[2]-.035)],[],[(0,1,2,3)])
                    ob=bpy.data.objects.new('Bamboo / lanceolate leaf',mesh);MODEL.objects.link(ob);mesh.materials.append(leaf)

# Rings and lattice on lanterns, stepped roof ridges and hanging brass beads.
for sx in [-1,1]:
    for sy in [-1,1]:
        x=sx*9.05;y=sy*6.25
        for z in [.74,.95,1.16]:
            for d in [-1,1]:
                box('Lantern / carved horizontal lattice',(x,y+d*.245,z),(.5,.028,.025),gold_dark,.005)
                box('Lantern / carved side lattice',(x+d*.245,y,z),(.028,.5,.025),gold_dark,.005)
        for k in range(3):
            z=1.36+k*.075;sz=.72-k*.16
            box('Lantern / layered tile eave',(x,y,z),(sz,sz,.042),rockmat,.012)
        for d in [-1,1]:
            line('Lantern / upswept roof corner',[(x,y,1.64),(x+d*.3,y+d*.3,1.48),(x+d*.48,y+d*.48,1.55)],gold_dark,.025)
        # Small ceremonial incense stand, on the outer garden edge.
        cx=sx*10.7;cy=sy*2.0
        cyl('Incense / octagonal plinth',(cx,cy,-.17),.65,.42,stone,8)
        cyl('Incense / bronze basin',(cx,cy,.12),.43,.25,gold_dark,32)
        torus('Incense / engraved lip',(cx,cy,.25),.44,.045,gold)
        for a in np.linspace(0,2*math.pi,12,endpoint=False):
            beam('Incense / fluted bronze wall',(cx+.42*math.cos(a),cy+.42*math.sin(a),.06),(cx+.42*math.cos(a),cy+.42*math.sin(a),.21),.02,gold)
        cyl('Incense / jade inner water',(cx,cy,.255),.38,.018,water)

# Fallen leaves on unoccupied margins.
for i in range(70):
    x=random.uniform(-9.3,9.3);y=random.choice([-1,1])*random.uniform(6.65,7.1)
    o=boulder('Garden / fallen leaf',(x,y,.08),(.06,.13,.01),petal)

# Correct UV scale for top-facing rock slabs; no procedural-only shader dependencies.
for o in list(MODEL.objects):
    if o.type!='MESH' or not o.data.uv_layers:continue
    if not any(m in [ink,stone,stone2,dark,rockmat] for m in o.data.materials):continue
    uv=o.data.uv_layers.active.data
    for poly in o.data.polygons:
        for li in poly.loop_indices:
            co=o.matrix_world@o.data.vertices[o.data.loops[li].vertex_index].co
            uv[li].uv=(co.x/3,co.y/3) if abs(poly.normal.z)>.5 else (co.x/3,co.z/3)
scene['artRevision']='6.0.1 courtyard revision 2 / embedded mineral maps, carved seals, masonry and garden'
bpy.ops.file.pack_all()
