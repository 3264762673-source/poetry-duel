import * as THREE from 'three';

const hostile=new Set(['attack','chainatk','pierce','shred']);
export function effectRoute(event){
  const a=event.actor==='player'?1:-1,t=event.target==='player'?1:-1;
  if(event.kind==='draw'||event.kind==='seek')return {from:[a*7.7,.5,a*3.8],to:[0,.4,a*5.4]};
  if(event.kind==='mend')return {from:[-a*7.7,.5,a*3.8],to:[a*7.7,.5,a*3.8]};
  return {from:[0,.5,a*1.9],to:[0,.5,(hostile.has(event.kind)?t:a)*1.9]};
}

export function createTableEffects(scene,stage){
  const pending=new Map(),active=[];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const listener=({detail:event})=>{
    if(reduced.matches||document.hidden||!stage.isConnected)return;
    const kind=hostile.has(event.kind)?'attack':event.kind;
    if(!['attack','defense','resonance'].includes(kind))return;
    pending.set(event.actor+kind,{...event,kind});
  };
  window.addEventListener('poem63:effect',listener);
  function remove(mesh){
    scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();
  }
  function reset(){pending.clear();for(const item of active)remove(item.mesh);active.length=0;}
  function launch(event,time){
    const attack=event.kind==='attack',guard=event.kind==='defense',route=effectRoute(event);
    const geometry=attack?new THREE.PlaneGeometry(.21,2.5):new THREE.RingGeometry(guard?.8:.65,1.02,guard?6:40);
    const material=new THREE.MeshBasicMaterial({color:attack?0xff9a6b:guard?0x99e5e0:0xf4cf78,transparent:true,depthWrite:false,side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(geometry,material);mesh.rotation.x=-Math.PI/2;
    mesh.rotation.z=attack?.32:0;
    const from=new THREE.Vector3(...route.from),to=new THREE.Vector3(...route.to);
    mesh.position.copy(attack?from:to);scene.add(mesh);active.push({mesh,from,to,attack,time});
  }
  return {
    reset,
    tick(time){
      for(const event of pending.values())launch(event,time);
      pending.clear();
      for(let i=active.length-1;i>=0;i--){
        const {mesh,from,to,attack,time:start}=active[i],p=Math.min(1,(time-start)/.36);
        if(attack)mesh.position.lerpVectors(from,to,Math.min(1,p*1.7));
        else mesh.scale.setScalar(.65+p*1.4);
        mesh.material.opacity=1-p*p;
        if(p===1){remove(mesh);active.splice(i,1)}
      }
    },
    dispose(){reset();window.removeEventListener('poem63:effect',listener)}
  };
}
