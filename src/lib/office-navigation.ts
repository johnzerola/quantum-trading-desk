import PF from 'pathfinding';
import type { Agent } from './agents';
import { OFFICE_STATIONS, OFFICE_PARTITIONS, OFFICE_PORTALS } from './office-layout';
export type Point = Agent['pos'];
export const BODY_RADIUS = 1.5;
export interface Obstacle { x: number; y: number; w: number; h: number }
const rect = (x:number,z:number,w:number,d:number):Obstacle => ({x:x*5+50,y:z*6+50,w:w*5,h:d*6});
export const OFFICE_OBSTACLES: Obstacle[] = [
  ...OFFICE_PARTITIONS.map(p=>rect(p.x,p.z,p.w,p.d)),
  ...OFFICE_STATIONS.map(s=>rect(s.x,s.z,2.3,1.2)),
  rect(7.3,-6,2.3,2),rect(0,.3,2.2,2.2),rect(4,7,3.5,1.1),rect(4,9,1.8,.8),
  rect(9.5,6.5,1.4,4),rect(-9.1,7.4,2.4,1),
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
export const OFFICE_DOORS = OFFICE_PORTALS.map(p=>({x:p.x*5+50,y:p.z*6+50}));
export function approachingDoor(p:Point){return OFFICE_DOORS.findIndex(d=>Math.abs(d.x-p.x)<7&&Math.abs(d.y-p.y)<8);}