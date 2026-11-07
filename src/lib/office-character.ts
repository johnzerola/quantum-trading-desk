import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import asset from '@/assets/models/office-agent.glb.asset.json';
import type { AnimationMind } from './office-animation';

export async function loadOfficeCharacter() {
  const gltf=await new GLTFLoader().loadAsync(asset.url);
  // The source includes a pistol prop; this office uses only the civilian body.
  const weapon=gltf.scene.getObjectByName('Pistol');if(weapon)weapon.visible=false;
  return {
    dispose(){gltf.scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>m.dispose());}});},
    create(parent:THREE.Group){
      const root=clone(gltf.scene);const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
      const scale=2/size.y;root.scale.setScalar(scale);root.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);parent.add(root);
      const mixer=new THREE.AnimationMixer(root);const idle=gltf.animations.find(c=>c.name==='Idle_Neutral');const walk=gltf.animations.find(c=>c.name==='Walk');
      const idleAction=idle?mixer.clipAction(idle):undefined,walkAction=walk?mixer.clipAction(walk):undefined;
      idleAction?.play();walkAction?.play();
      const upper=[root.getObjectByName('UpperLeg.L'),root.getObjectByName('UpperLeg.R')],lower=[root.getObjectByName('LowerLeg.L'),root.getObjectByName('LowerLeg.R')],arms=[root.getObjectByName('UpperArm.L'),root.getObjectByName('UpperArm.R')];
      return {update(dt:number,m:AnimationMind,moving:boolean,paused:boolean){if(paused)return;mixer.update(dt);idleAction?.setEffectiveWeight(moving?0:1);walkAction?.setEffectiveWeight(moving?1:0);if(m.seated>0){upper.forEach(b=>{if(b)b.rotation.x-=1.4*m.seated;});lower.forEach(b=>{if(b)b.rotation.x+=1.35*m.seated;});arms.forEach((b,i)=>{if(b)b.rotation.x-=.75*m.seated+(m.state==='TYPING'?Math.sin(m.elapsed*9+i)*.05:0);});}root.position.y=-bounds.min.y*scale-.28*m.seated;},dispose(){mixer.stopAllAction();mixer.uncacheRoot(root);parent.remove(root);}};
    },
  };
}