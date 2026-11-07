import PF from 'pathfinding';
import { canAdvance } from './office-animation';
import type { Agent } from './agents';
import { OFFICE_STATIONS, OFFICE_PARTITIONS, OFFICE_PORTALS, OFFICE_FURNITURE } from './office-layout';
export type Point = Agent['pos'];
export const BODY_RADIUS = 1.5;
export interface Obstacle { x: number; y: number; w: number; h: number }
const rect = (x:number,z:number,w:number,d:number):Obstacle => ({x:x*5+50,y:z*6+50,w:w*5,h:d*6});
export const OFFICE_OBSTACLES: Obstacle[] = [
  ...OFFICE_PARTITIONS.map(p=>rect(p.x,p.z,p.w,p.d)),
  ...OFFICE_STATIONS.map(s=>rect(s.x,s.z,2.6,1.35)),
  ...OFFICE_FURNITURE.map(f=>rect(f.x,f.z,f.w,f.d)),
];
export function walkable(p:Point, obstacles=OFFICE_OBSTACLES) {
  return p.x>=3&&p.x<=103&&p.y>=1&&p.y<=112&&!obstacles.some(o=>Math.abs(p.x-o.x)<o.w/2+BODY_RADIUS&&Math.abs(p.y-o.y)<o.h/2+BODY_RADIUS*6/5);
}
/** Swept check, not just endpoint checks: no diagonal corner cutting or tunnelling. */
export function clearSegment(from:Point,to:Point,obstacles=OFFICE_OBSTACLES){
 const steps=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)*4));
 for(let i=0;i<=steps;i++){const t=i/steps;if(!walkable({x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t},obstacles))return false;}
 return true;
}
export function nearestWalkable(p:Point):Point {
  if(walkable(p))return {...p};
  const base={x:Math.round(Math.max(3,Math.min(103,p.x))),y:Math.round(Math.max(1,Math.min(112,p.y)))};
  for(let r=0;r<115;r++)for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;const q={x:base.x+dx,y:base.y+dy};if(walkable(q))return q;}
  return {x:50,y:50};
}
let template: PF.Grid | undefined;
/** Round corners only when the complete sampled curve remains obstacle-free. */
export function smoothOfficeRoute(from:Point,route:Point[],obstacles=OFFICE_OBSTACLES):Point[]{
  const result:Point[]=[];
  const distance=(a:Point,b:Point)=>Math.hypot(b.x-a.x,(b.y-a.y)*5/6);
  const toward=(a:Point,b:Point,d:number)=>{const t=Math.min(1,d/distance(a,b));return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};};
  for(let i=0;i<route.length;i++){
    const corner=route[i],before=i?route[i-1]:from,after=route[i+1];
    if(!after){result.push(corner);continue;}
    const radius=Math.min(2.5,distance(before,corner)*.35,distance(corner,after)*.35);
    if(radius<.1){result.push(corner);continue;}
    const entry=toward(corner,before,radius),exit=toward(corner,after,radius);
    const curve:Point[]=[entry];
    for(let n=1;n<=6;n++){const t=n/6,u=1-t;curve.push({x:u*u*entry.x+2*u*t*corner.x+t*t*exit.x,y:u*u*entry.y+2*u*t*corner.y+t*t*exit.y});}
    let previous=result.at(-1)??from;
    const safe=curve.every(p=>{const ok=clearSegment(previous,p,obstacles);previous=p;return ok;})&&clearSegment(exit,after,obstacles);
    result.push(...(safe?curve:[corner]));
  }
  return result;
}
export function officeRoute(from:Point,to:Point,others:Point[]=[]):Point[] {
  if(!template){template=new PF.Grid(111,115);for(let y=0;y<115;y++)for(let x=0;x<111;x++)template.setWalkableAt(x,y,walkable({x,y}));}
  const a=nearestWalkable(from),b=nearestWalkable(to);
  const gridPoint=(p:Point)=>nearestWalkable({x:Math.round(p.x),y:Math.round(p.y)});
  const start=gridPoint(a),end=gridPoint(b);
  const grid=template.clone();
  const obstacles=[...OFFICE_OBSTACLES,...others.filter(o=>Math.hypot(o.x-a.x,o.y-a.y)>3&&Math.hypot(o.x-b.x,o.y-b.y)>3).map(o=>({x:o.x,y:o.y,w:3,h:3}))];
  if(others.length)for(let y=0;y<115;y++)for(let x=0;x<111;x++)if(!walkable({x,y},obstacles))grid.setWalkableAt(x,y,false);
  const path=new PF.AStarFinder({allowDiagonal:false}).findPath(start.x,start.y,end.x,end.y,grid);
  if(!path.length||!clearSegment(a,start,obstacles)||!clearSegment(end,b,obstacles))return [];
  const points=[...path.map(([x,y])=>({x,y})),b];
  // Shorten only along verified clear segments; retain exact safe seat approach.
  const route:Point[]=[];let current=a;
  for(let i=0;i<points.length;){let j=i;while(j+1<points.length&&clearSegment(current,points[j+1],obstacles))j++;const next=points[j];if(!clearSegment(current,next,obstacles))return [];if(Math.hypot(next.x-current.x,next.y-current.y)>.001)route.push(next);current=next;i=j+1;}
   return smoothOfficeRoute(a,route,obstacles);
}
export const OFFICE_DOORS = OFFICE_PORTALS.map(p=>({x:p.x*5+50,y:p.z*6+50}));
export function approachingDoor(p:Point){return OFFICE_DOORS.findIndex(d=>Math.abs(d.x-p.x)<7&&Math.abs(d.y-p.y)<8);}/** Side step for a blocked walker: perpendicular, free of furniture and other bodies, so head-on pairs in doors/corridors un-jam. */
export function yieldPoint(current:Point,next:Point,others:Point[],obstacles=OFFICE_OBSTACLES,passage:Point[]=[]):Point|null{
 const dx=next.x-current.x,dy=next.y-current.y,len=Math.hypot(dx,dy)||1;const px=-dy/len,py=dx/len;
  for(const back of [0,-2,-4,-6,-10,-14]){for(const d of [4,-4,6,-6,8,-8,3,-3,0]){const q={x:current.x+px*d+dx/len*back,y:current.y+py*d+dy/len*back};
   if(approachingDoor(q)>=0)continue;
   const outsidePassage=passage.every((p,i)=>{const prev=passage[i-1]??p,dx=p.x-prev.x,dy=(p.y-prev.y)*5/6,ox=q.x-prev.x,oy=(q.y-prev.y)*5/6,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,(ox*dx+oy*dy)/l)):0;return Math.hypot(ox-dx*t,oy-dy*t)>=3.5;});
   if(outsidePassage&&clearSegment(current,q,obstacles)&&canAdvance(current,q,others)&&others.every(o=>Math.hypot(q.x-o.x,(q.y-o.y)*5/6)>=3.2))return q;}}
 return null;
}
/** A tight doorway may require backing around a corner before stepping aside. */
export function yieldRoute(current:Point,next:Point,others:Point[],passage:Point[]):Point[]{
 const direct=yieldPoint(current,next,others,undefined,passage);
 if(direct)return [direct];
 for(const r of [6,10,14,18])for(let i=0;i<16;i++){
  const angle=i*Math.PI/8,q={x:current.x+Math.cos(angle)*r,y:current.y+Math.sin(angle)*r*6/5};
  if(!walkable(q)||approachingDoor(q)>=0||!yieldPoint(q,q,others,undefined,passage))continue;
  // Point must itself be outside the entire reserved passage.
  const margin=passage.every((p,i)=>{const prev=passage[i-1]??p,dx=p.x-prev.x,dy=(p.y-prev.y)*5/6,ox=q.x-prev.x,oy=(q.y-prev.y)*5/6,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,(ox*dx+oy*dy)/l)):0;return Math.hypot(ox-dx*t,oy-dy*t)>=3.5;});
  if(!margin)continue;
  const blockers=others.map(o=>({x:o.x,y:o.y,w:3.1,h:3.72}));
  const route=officeRoute(current,q,others);let prev=current;
  const safe=route.every(p=>{const ok=clearSegment(prev,p,[...OFFICE_OBSTACLES,...blockers])&&canAdvance(prev,p,others);prev=p;return ok;});
  if(route.length&&safe)return route;
 }
 return [];
}
/** Right of way: only the lower-priority agent of a jammed pair yields, so they never both step aside forever. */
export function shouldYield(id:string,blockerIds:string[]){return blockerIds.some(b=>b<id);}
