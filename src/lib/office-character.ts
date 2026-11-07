import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import asset from '@/assets/models/office-agent.glb.asset.json';
import { agentAppearance } from './agent-appearance';
import type { AnimationMind } from './office-animation';

export async function loadOfficeCharacter() {
  const gltf=await new GLTFLoader().loadAsync(asset.url);
  // The source includes a pistol prop; this office uses only the civilian body.
  const weapon=gltf.scene.getObjectByName('Pistol');if(weapon)weapon.visible=false;
  return {
    dispose(){gltf.scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>m.dispose());}});},
    create(parent:THREE.Group,id:string,colors:Record<string,THREE.Color>){
      const root=clone(gltf.scene);const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
      const look=agentAppearance(id);const scale=look.height/size.y;root.scale.set(scale*look.width,scale,scale);root.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);parent.add(root);
      const ownedMaterials:THREE.Material[]=[],ownedGeometry:THREE.BufferGeometry[]=[];
      root.traverse(o=>{if(o instanceof THREE.Mesh){const change=(m:THREE.Material)=>{if(m.name!=='Suit'&&m.name!=='Tie')return m;const copy=m.clone();if(copy instanceof THREE.MeshStandardMaterial){copy.color.copy(colors[m.name==='Suit'?look.outfit:'scene-lamp']);copy.vertexColors=false;}ownedMaterials.push(copy);return copy;};o.material=Array.isArray(o.material)?o.material.map(change):change(o.material);}});
      root.updateMatrixWorld(true);const head=root.getObjectByName('Head');const headMesh=root.getObjectByName('Suit_Head');
      if(head&&headMesh){const hb=new THREE.Box3().setFromObject(headMesh),hc=hb.getCenter(new THREE.Vector3());const accessory=new THREE.Group();head.add(accessory);accessory.position.copy(head.worldToLocal(hc));
        const addBox=(w:number,h:number,d:number,x:number,y:number,z:number,token:string)=>{const g=new THREE.BoxGeometry(w/scale,h/scale,d/scale);const m=new THREE.MeshLambertMaterial({color:colors[token]});ownedGeometry.push(g);ownedMaterials.push(m);const o=new THREE.Mesh(g,m);o.position.set(x/scale,y/scale,z/scale);accessory.add(o);};
        if(look.accessory==='glasses'){for(const x of [-.1,.1])addBox(.17,.09,.035,x,.02,.16,'scene-frame');addBox(.06,.025,.035,0,.02,.16,'scene-lamp');}
        if(look.accessory==='headset'){for(const x of [-.22,.22])addBox(.09,.18,.12,x,0,0,look.outfit);addBox(.48,.05,.1,0,.22,0,'scene-frame');addBox(.045,.045,.23,.23,-.08,.1,'scene-frame');}
        if(look.accessory==='cap'){addBox(.45,.13,.35,0,.23,0,look.outfit);addBox(.38,.04,.19,0,.18,.23,look.outfit);}
      }
      const mixer=new THREE.AnimationMixer(root);const idle=gltf.animations.find(c=>c.name==='Idle_Neutral');const walk=gltf.animations.find(c=>c.name==='Walk');
      const idleAction=idle?mixer.clipAction(idle):undefined,walkAction=walk?mixer.clipAction(walk):undefined;
      idleAction?.play();walkAction?.play();
      const upper=[root.getObjectByName('UpperLeg.L'),root.getObjectByName('UpperLeg.R')],lower=[root.getObjectByName('LowerLeg.L'),root.getObjectByName('LowerLeg.R')],arms=[root.getObjectByName('UpperArm.L'),root.getObjectByName('UpperArm.R')];
      let walkWeight=0;
      return {update(dt:number,m:AnimationMind,moving:boolean,paused:boolean,speed=2.5){if(paused)return;walkWeight+=((moving?Math.min(1,speed/.8):0)-walkWeight)*(1-Math.exp(-10*dt));idleAction?.setEffectiveWeight(1-walkWeight);walkAction?.setEffectiveWeight(walkWeight);walkAction?.setEffectiveTimeScale(Math.max(.15,Math.min(1.3,speed/2.5)));mixer.update(dt);if(m.seated>0){upper.forEach(b=>{if(b)b.rotation.x-=1.4*m.seated;});lower.forEach(b=>{if(b)b.rotation.x+=1.35*m.seated;});arms.forEach((b,i)=>{if(b)b.rotation.x-=.75*m.seated+(m.state==='TYPING'?Math.sin(m.elapsed*9+i)*.05:0);});}root.position.y=-bounds.min.y*scale-.28*m.seated;},dispose(){mixer.stopAllAction();mixer.uncacheRoot(root);parent.remove(root);ownedMaterials.forEach(m=>m.dispose());ownedGeometry.forEach(g=>g.dispose());}};
    },
  };
}