import * as THREE from 'three';

const palette={金:0xe4bd62,木:0x71d39c,水:0x7cd7f2,火:0xff9273,土:0xd6b78c};
const hostile=new Set(['attack','chainatk','pierce','shred']);
export function effectRoute(event) {
  const a=event.actor==='player'?1:-1,t=event.target==='player'?1:-1;
  if(event.kind==='draw'||event.kind==='seek')return {from:[a*7.7,.5,a*3.8],to:[0,.4,a*5.4]};
  if(event.kind==='mend')return {from:[-a*7.7,.5,a*3.8],to:[a*7.7,.5,a*3.8]};
  return {from:[0,.5,a*1.9],to:[0,.5,(hostile.has(event.kind)?t:a)*1.9]};
}

export function createTableEffects(scene,stage) {
  const queue=[],active=[];let previous=0,next=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const notice=document.createElement('div');notice.id='tableEffectNotice';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');notice.hidden=true;
  const title=document.createElement('strong'),text=document.createElement('span');notice.append(title,text);stage.appendChild(notice);
  const listener=e=>{if(queue.length<64)queue.push(e.detail)};window.addEventListener('poem63:effect',listener);
  function clear(){queue.length=0;for(const a of active)dispose(a);active.length=0;notice.hidden=true;next=0;}
  function dispose(a){scene.remove(a.group);a.group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}
  function launch(event,time){
    const route=effectRoute(event),from=new THREE.Vector3(...route.from),to=new THREE.Vector3(...route.to),color=palette[event.color]||palette.金;
    title.textContent=(event.actor==='player'?'我方 · ':'对方 · ')+event.title;
    text.textContent=event.result;notice.hidden=false;notice.dataset.kind=event.kind;notice.style.setProperty('--effect-color','#'+color.toString(16).padStart(6,'0'));notice.dataset.lastEffect=event.kind;
    const group=new THREE.Group();group.name='Resolved_'+event.kind;
    const ring=new THREE.Mesh(new THREE.RingGeometry(.8,.86,64),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.copy(to);group.add(ring);
    const beam=new THREE.Mesh(new THREE.SphereGeometry(.13,12,8),new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false}));beam.position.copy(from);group.add(beam);
    const points=[];for(let i=0;i<28;i++){const angle=i*Math.PI*2/28;points.push(Math.cos(angle),Math.sin(i*8.3)*.35,Math.sin(angle))}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    const sparks=new THREE.Points(geo,new THREE.PointsMaterial({color,size:.065,transparent:true,depthWrite:false}));sparks.position.copy(to);group.add(sparks);scene.add(group);
    active.push({group,ring,beam,sparks,from,to,start:time,duration:reduced.matches?.35:1.1,big:event.big});
  }
  return {
    reset:clear,
    tick(time){
      if(time-previous>3)clear();previous=time;
      if(queue.length&&time>=next){launch(queue.shift(),time);next=time+(reduced.matches?.45:.62)}
      for(let i=active.length-1;i>=0;i--){const a=active[i],p=Math.min(1,(time-a.start)/a.duration),move=Math.min(1,p*2.3);a.beam.position.lerpVectors(a.from,a.to,move);a.beam.position.y+=Math.sin(move*Math.PI)*1.3;a.beam.material.opacity=1-p;
        const scale=1+p*(a.big?3:1.5);a.ring.scale.setScalar(scale);a.ring.material.opacity=(1-p)*.85;a.sparks.scale.setScalar(scale);a.sparks.material.opacity=1-p;
        if(p===1){dispose(a);active.splice(i,1)}
      }
      if(!queue.length&&!active.length&&time>next+1.4)notice.hidden=true;
    },
    dispose(){clear();window.removeEventListener('poem63:effect',listener);notice.remove()}
  };
}
