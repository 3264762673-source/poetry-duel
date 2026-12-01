import bpy
from pathlib import Path
OUT=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(OUT/'poemfight-table-6.0.1.blend'))
scene=bpy.context.scene;model=bpy.data.collections['POEMFIGHT_6_0_1_TABLE']
tints={'Stone / deep ink jade':(.17,.27,.20,1),'Stone / grey celadon':(.55,.49,.33,1),'Stone / weathered celadon':(.34,.40,.26,1),'Cliff / fractured blue limestone':(.19,.24,.18,1)}
for name,tint in tints.items():
    mat=bpy.data.materials[name];nodes=mat.node_tree.nodes;links=mat.node_tree.links;p=nodes.get('Principled BSDF');old=p.inputs['Base Color'].links[0].from_socket
    mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;mix.inputs[2].default_value=tint;links.new(old,mix.inputs[1]);links.new(mix.outputs[0],p.inputs['Base Color'])
exec(compile((OUT/'apply_pbr.py').read_text(encoding='utf-8').split("scene['materialSource']=",1)[1].join(["scene['materialSource']=",'']), 'export_refined.py','exec'))
