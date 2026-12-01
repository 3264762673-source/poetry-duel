import bpy, math, json
from pathlib import Path
OUT=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(OUT/'poemfight-table-6.0.1.blend'))
scene=bpy.context.scene
model=bpy.data.collections['POEMFIGHT_6_0_1_TABLE']
maps={}
for key in ['Diffuse','nor_gl','Rough']:
    image=bpy.data.images.load(str(OUT/'textures'/f'{key}.jpg'),check_existing=True)
    if key!='Diffuse':image.colorspace_settings.name='Non-Color'
    image.pack();maps[key]=image
for name in ['Stone / deep ink jade','Stone / grey celadon','Stone / weathered celadon','Cliff / fractured blue limestone']:
    mat=bpy.data.materials[name];nodes=mat.node_tree.nodes;links=mat.node_tree.links;p=nodes.get('Principled BSDF')
    for key,socket in [('Diffuse','Base Color'),('Rough','Roughness')]:
        t=nodes.new('ShaderNodeTexImage');t.image=maps[key];links.new(t.outputs['Color'],p.inputs[socket])
    t=nodes.new('ShaderNodeTexImage');t.image=maps['nor_gl'];nm=nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.6;links.new(t.outputs['Color'],nm.inputs['Color']);links.new(nm.outputs['Normal'],p.inputs['Normal'])
    p.inputs['Metallic'].default_value=.02
# Larger world-space tiling so joints agree with the courtyard scale.
for o in model.objects:
    if o.type!='MESH' or not o.data.uv_layers:continue
    for uv in o.data.uv_layers.active.data:uv.uv*=.55
scene['materialSource']='Rock Tile Floor, Poly Haven, CC0, local packed 2K diffuse/roughness/OpenGL normals'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'poemfight-table-6.0.1.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in model.objects:o.select_set(True)
bpy.context.view_layer.objects.active=next(iter(model.objects))
bpy.ops.export_scene.gltf(filepath=str(OUT/'poemfight-table-6.0.1.glb'),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_cameras=False,export_lights=False,export_materials='EXPORT',export_extras=True)
cam=scene.camera;from mathutils import Vector
cam.location=(15.8,-22.8,23.7);cam.rotation_euler=(Vector((0,0,-.12))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=31.5
scene.render.filepath=str(OUT/'poemfight-table-6.0.1-preview.png');bpy.ops.render.render(write_still=True)
cam.location=(0,-9,25);cam.rotation_euler=(Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=27.2
scene.render.filepath=str(OUT/'poemfight-table-6.0.1-layout.png');bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'poemfight-table-6.0.1.blend'))
print('COURTYARD_PBR_COMPLETE')
