import PF from 'pathfinding';
import type { Agent } from './agents';
export type Point = Agent['pos'];
export const BODY_RADIUS = 1.5;
export interface Obstacle { x: number; y: number; w: number; h: number }
const rect = (x:number,z:number,w:number,d:number):Obstacle => ({x:x*5+50,y:z*6+50,w:w*5,h:d*6});
export const OFFICE_OBSTACLES: Obstacle[] = [
  ...[-1.9,1.9].flatMap(x => [-4,4].flatMap(z => [rect(x,z-2.5,.15,3.2),rect(x,z+2.5,.15,3.2)])),
  ...[-6.5,6.5].map(x => rect(x,0,8.5,.15)),
  ...[[-8,-6],[-4,-6],[4,-6],[8,-6],[-8,3],[-4,3]].map(([x,z])=>rect(x,z,2.3,1.2)),
  rect(6,4,3.4,2.2), rect(0,9,3,1.1),rect(0,7.5,1.6,.8),rect(3,9,1.3,.7),rect(5.2,9,.9,.8),
  rect(-9.6,-8.5,2.2,.45), ...[[-10,-8],[10,-8],[-10,9],[10,9]].map(([x,z])=>rect(x,z,.7,.7)),
];
export function walkable(p:Point, obstacles=OFFICE_OBSTACLES) {
  return p.x>=3&&p.x<=97&&p.y>=1&&p.y<=112&&!obstacles.some(o=>Math.abs(p.x-o.x)<o.w/2+BODY_RADIUS&&Math.abs(p.y-o.y)<o.h/2+BODY_RADIUS);
}
export function nearestWalkable(p:Point):Point {
  const base={x:Math.round(Math.max(3,Math.min(97,p.x))),y:Math.round(Math.max(1,Math.min(112,p.y)))};
  for(let r=0;r<115;r++)for(let dx=-r;dx<=r;dx++)for(const dy of r ? [-r,r] : [0]){const q={x:base.x+dx,y:base.y+dy};if(walkable(q))return q;}
  return {x:50,y:50};
}
let template: PF.Grid | undefined;
export function officeRoute(from:Point,to:Point):Point[] {
  if(!template){template=new PF.Grid(101,115);for(let y=0;y<115;y++)for(let x=0;x<101;x++)template.setWalkableAt(x,y,walkable({x,y}));}
  const a=nearestWalkable(from),b=nearestWalkable(to);
  const path=new PF.AStarFinder({allowDiagonal:true,dontCrossCorners:true}).findPath(a.x,a.y,b.x,b.y,template.clone());
  return path.slice(1).map(([x,y])=>({x,y}));
}
export const OFFICE_DOORS = [-1.9,1.9].flatMap(x => [-4,4].map(z=>({x:x*5+50,y:z*6+50})));
export function approachingDoor(p:Point){return OFFICE_DOORS.findIndex(d=>Math.abs(d.x-p.x)<7&&Math.abs(d.y-p.y)<8);}