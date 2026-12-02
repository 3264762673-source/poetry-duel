import * as THREE from 'three';

export function mountInkDesk(model,stage){
  const marks=[],lanterns=[],states={player:0,enemy:0},pulse=new THREE.Vector2();
  const lights=model.parent.children.filter(item=>item.isPointLight&&item.name.startsWith('DeskLight_'));
  const paint=new THREE.TextureLoader().load('art/ink-table/lake-lacquer.webp');
  paint.colorSpace=THREE.SRGBColorSpace;paint.flipY=false;
  let previous=0,round=0;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  model.traverse(node=>{
    if(node.isMesh){
      node.castShadow=true;node.receiveShadow=true;
      const mat=node.material;
      if(mat.name==='InkRiver'&&!mat.map){
        mat.map=paint;mat.color.set('#c7c1aa');mat.roughness=.84;
        mat.onBeforeCompile=program=>{
          program.uniforms.inkPulse={value:pulse};
          program.fragmentShader='uniform vec2 inkPulse;\n'+program.fragmentShader;
          program.fragmentShader=program.fragmentShader.replace('#include <map_fragment>',`
            #include <map_fragment>
            float paperTone = dot(diffuseColor.rgb, vec3(0.24,0.56,0.20));
            diffuseColor.rgb = mix(vec3(0.014,0.031,0.048),diffuseColor.rgb,0.44);
            diffuseColor.rgb *= 0.92 + 0.08 * sin(vMapUv.y * 640.0);
            float pulseWeight = mix(inkPulse.y,inkPulse.x,step(0.5,vMapUv.y));
            diffuseColor.rgb += pulseWeight * (0.04+0.13*paperTone)*vec3(1.0,0.43,0.19);
          `);
        };
        mat.needsUpdate=true;
      }
    }
    const key=/^(Fragment|Fissure|Jade|Lamp)_(player|enemy)_(\d\d|L|R)$/.exec(node.name);
    if(!key)return;
    const [,kind,seat,id]=key;
    marks.push({node,kind,seat,index:Number(id)||0,x:node.position.x,y:node.position.y,z:node.position.z});
    if(kind==='Fissure')node.visible=false;
    if(kind==='Lamp')node.traverse(mesh=>{
      if(mesh.material?.name==='LanternPaper'){
        const m=mesh.material.clone();mesh.material=m;lanterns.push({seat,mat:m});
      }
    });
  });
  function sync(s){
    for(const side of ['player','enemy']){
      const p=s?.[side],fraction=p?p.life/Math.max(1,p.initialLife):1;
      const level=fraction<=.25?2:fraction<=.5?1:0;
      states[side]=level;stage.dataset[side+'Wear']=String(level);
    }
    if(!s?.lastClash){round=0;pulse.set(0,0);return}
    if(round!==s.lastClash.round){
      round=s.lastClash.round;
      const strength=p=>p?.lost||p?.broken?1:p?.blocked?0.45:0;
      pulse.set(strength(s.lastClash.player),strength(s.lastClash.enemy));
    }
  }
  function tick(t){
    const dt=Math.min(.1,Math.max(0,t-previous));previous=t;
    const k=reduced.matches?1:1-Math.exp(-11*dt);
    for(const item of marks){
      const {node,kind,seat,index,x,y,z}=item,level=states[seat],sign=seat==='player'?1:-1;
      const strength=seat==='player'?pulse.x:pulse.y;
      if(kind==='Fissure'){node.visible=level>=1&&(index%2===0||level===2);continue}
      let lift=0,tilt=0,shift=0,sideways=0;
      if(kind==='Fragment'){
        const loose=(index*7%13)/12;
        if(level){lift=-level*level*loose*.20;tilt=level*loose*.18;shift=level*level*loose*.15;sideways=Math.sin(index*7)*level*.083;}
        if(!reduced.matches)lift+=strength*.13*Math.sin(t*43+index);
      }else if(kind==='Lamp'){tilt=level===2?.19:0;}
      else if(kind==='Jade'){tilt=level*.25;shift=level*.15;}
      node.position.x=THREE.MathUtils.lerp(node.position.x,x+sideways,k);
      node.position.y=THREE.MathUtils.lerp(node.position.y,y+lift,k);
      node.position.z=THREE.MathUtils.lerp(node.position.z,z+sign*shift,k);
      node.rotation.x=THREE.MathUtils.lerp(node.rotation.x,-sign*tilt,k);
    }
    for(const {seat,mat} of lanterns){
      const level=states[seat];mat.emissiveIntensity=level===2?.045:level===1?.60:1.75;
      if(!reduced.matches&&level===1)mat.emissiveIntensity+=.15*Math.sin(t*9);
      mat.color.setHex(level===2?0x795246:0xffbf72);
    }
    for(const light of lights){
      const level=states[light.name.slice('DeskLight_'.length)];
      light.intensity=level===2?.15:level===1?2.2:5.5;
    }
    pulse.multiplyScalar(Math.exp(-6*dt));
  }
  function view(){
    return Object.fromEntries(['player','enemy'].map(seat=>[seat,{
      level:states[seat],
      fissures:marks.filter(m=>m.seat===seat&&m.kind==='Fissure'&&m.node.visible).length,
      lamp:lanterns.find(l=>l.seat===seat)?.mat.emissiveIntensity
    }]));
  }
  return {sync,tick,view,dispose(){paint.dispose();for(const item of lanterns)item.mat.dispose();}};
}
