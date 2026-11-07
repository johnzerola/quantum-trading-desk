import type { Point } from './office-navigation';
export type AnimationState='IDLE'|'WALKING'|'APPROACHING'|'SITTING_DOWN'|'WORKING'|'TYPING'|'READING'|'USING_MOUSE'|'STANDING_UP'|'MEETING'|'BREAK'|'INTERACTING'|'REACTING';
export interface AnimationMind { state:AnimationState; elapsed:number; seated:number }
export const TRANSITION_SECONDS=.65;
export function initialAnimation():AnimationMind{return {state:'IDLE',elapsed:0,seated:0};}
export function stepAnimation(m:AnimationMind,dt:number,moving:boolean,seat:boolean,mode:'work'|'meeting'|'break'|'coffee',reacting=false):AnimationMind {
  let state=m.state,elapsed=m.elapsed+Math.max(0,dt);
  if(moving){state=m.seated>0?'STANDING_UP':'WALKING';}
  else if(reacting&&m.seated>.99)state='REACTING';
  else if(seat){
    if(m.seated<1)state='SITTING_DOWN';
    else if(mode==='meeting')state='MEETING';
    else if(mode==='break')state='BREAK';
    else state=(['READING','TYPING','USING_MOUSE'] as const)[Math.floor(elapsed/3)%3];
  } else state=mode==='coffee'?'INTERACTING':'IDLE';
  if(state!==m.state&&!['READING','TYPING','USING_MOUSE'].includes(state))elapsed=0;
  const seated=Math.max(0,Math.min(1,m.seated+(seat&&!moving?1:-1)*dt/TRANSITION_SECONDS));
  return {state,elapsed,seated};
}
export function turnToward(current:number,target:number,dt:number){const delta=Math.atan2(Math.sin(target-current),Math.cos(target-current)),time=Math.max(0,dt);const step=delta*(1-Math.exp(-6*time)),limit=2.8*time;return current+Math.max(-limit,Math.min(limit,step));}
export function smoothSpeed(current:number,target:number,dt:number){const limit=Math.max(0,dt)*(target>current?4:6);return Math.max(0,current+Math.max(-limit,Math.min(limit,target-current)));}
export function movementSpeed(distance:number,turn:number){return 2.5*Math.max(.25,Math.min(1,distance/.5))*Math.max(.35,1-Math.abs(turn)/Math.PI*.65);}
export function canAdvance(position:Point,next:Point,others:Point[]){
 const dx=next.x-position.x,dy=(next.y-position.y)*5/6,length=dx*dx+dy*dy;
 return others.every(o=>{const ox=o.x-position.x,oy=(o.y-position.y)*5/6,start=Math.hypot(ox,oy),end=Math.hypot(next.x-o.x,(next.y-o.y)*5/6);
  // Allow an already crowded character to escape, never deepen the overlap.
  if(start<3)return end>=start&&ox*dx+oy*dy<=0;
  const t=length?Math.max(0,Math.min(1,(ox*dx+oy*dy)/length)):0;
  return Math.hypot(ox-dx*t,oy-dy*t)>=3;
 });
}