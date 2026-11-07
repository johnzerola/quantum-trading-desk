import { describe,it,expect } from 'vitest';
import { officeRoute,walkable,nearestWalkable,clearSegment,smoothOfficeRoute } from '@/lib/office-navigation';
import { OFFICE_FURNITURE } from '@/lib/office-layout';
import { initialAnimation,stepAnimation,TRANSITION_SECONDS,canAdvance,turnToward,smoothSpeed } from '@/lib/office-animation';
import { OFFICE_SEATS,reserveSeat,tradingSeat,agentTradeSummary } from '@/lib/office-state';
import type { Agent,Operation } from '@/lib/agents';
describe('office navigation and animation',()=>{
 it('routes across departments using only accessible cells',()=>{const route=officeRoute({x:10,y:30},{x:90,y:85});expect(route.length).toBeGreaterThan(0);expect(route.every(p=>walkable(p))).toBe(true);expect(route.at(-1)).toEqual(nearestWalkable({x:90,y:85}));});
 it('moves targets inside furniture to a free approach',()=>{expect(walkable({x:10,y:11})).toBe(false);expect(walkable(nearestWalkable({x:10,y:11}))).toBe(true);});
 it('blocks chairs, benches, shelves, plants, café table and armchair',()=>{for(const f of OFFICE_FURNITURE)expect(walkable({x:f.x*5+50,y:f.z*6+50}),JSON.stringify(f)).toBe(false);});
 it('rejects a step crossing a desk even with clear endpoints',()=>{expect(clearSegment({x:10,y:2},{x:10,y:30})).toBe(false);});
 it('preserves the exact accessible destination rather than rounding into a chair',()=>{const end=OFFICE_SEATS[0].approachPoint;expect(officeRoute({x:50,y:72},end).at(-1)).toEqual(end);});
 it('every continuous path between seats avoids all furniture',()=>{for(const a of OFFICE_SEATS)for(const b of OFFICE_SEATS){if(a===b)continue;const route=officeRoute(a.exitPoint,b.approachPoint);expect(route.length,`${a.id} → ${b.id}`).toBeGreaterThan(0);let prev=a.exitPoint;for(const p of route){expect(clearSegment(prev,p),`${a.id} → ${b.id}`).toBe(true);prev=p;}}});
 it('reserves each chair exclusively and never wraps trading seats',()=>{const used=new Map<string,string>();const a=reserveSeat('a','trading',used);const b=reserveSeat('b','trading',used);expect(a?.id).not.toBe(b?.id);expect(reserveSeat('c','trading',used)).toBeUndefined();expect(tradingSeat(2)).toBeUndefined();});
 it('keeps the previous chair reserved until its occupant finishes standing',()=>{const used=new Map<string,string>();const old=reserveSeat('a','trading',used);if(!old)throw Error('missing seat');reserveSeat('a','meeting',used,old.id);expect(used.get(old.id)).toBe('a');expect(reserveSeat('b','trading',used)?.id).not.toBe(old.id);});
 it('provides accessible approach and exit points for every seat',()=>{for(const s of OFFICE_SEATS){expect(walkable(s.approachPoint),s.id).toBe(true);expect(walkable(s.exitPoint),s.id).toBe(true);}});
 it('stands up fully before walking from a seated state',()=>{let m=initialAnimation();for(let i=0;i<20;i++)m=stepAnimation(m,.05,false,true,'work');expect(m.seated).toBe(1);m=stepAnimation(m,.1,true,false,'work');expect(m.state).toBe('STANDING_UP');expect(m.seated).toBeGreaterThan(0);for(let i=0;i<20;i++)m=stepAnimation(m,.05,true,false,'work');expect(m.state).toBe('WALKING');expect(m.seated).toBe(0);expect(TRANSITION_SECONDS).toBe(.65);});
 it('prevents approaching another standing character closer than the body gap',()=>{expect(canAdvance({x:0,y:0},{x:1,y:0},[{x:3,y:0}])).toBe(false);});
 it('rejects swept body tunnelling even when both endpoints are free',()=>{expect(canAdvance({x:0,y:0},{x:8,y:0},[{x:4,y:0}])).toBe(false);});
 it('allows retreat from an existing overlap but not passing through it',()=>{expect(canAdvance({x:0,y:0},{x:-1,y:0},[{x:2,y:0}])).toBe(true);expect(canAdvance({x:0,y:0},{x:5,y:0},[{x:2,y:0}])).toBe(false);});
 it('office labels use net registered P&L, not a fictitious gross result',()=>{const a:Agent={id:'a',name:'A',role:'',emoji:'',task:'',status:'idle',hits:0,misses:0,pos:{x:10,y:30}};const op:Operation={id:'1',agentId:'a',symbol:'BTCUSDT',side:'LONG',status:'closed',entry:100,exit:110,quantity:2,feeIn:1,feeOut:1,simulated:true};expect(agentTradeSummary(a,[op],{}).pnl).toBe(18);});
});
describe('reference office layout',()=>{it('places trading upper-left, meeting upper-right and café lower-right',()=>{expect(OFFICE_SEATS.find(s=>s.id==='trade-1')?.seatPoint.x).toBe(10);expect(OFFICE_SEATS.find(s=>s.id==='trade-1')?.seatPoint.y).toBeCloseTo(17.6);expect(OFFICE_SEATS.find(s=>s.id==='meeting-1')?.seatPoint.x).toBe(78);expect(OFFICE_SEATS.find(s=>s.id==='lounge-1')?.seatPoint.x).toBe(65);expect(OFFICE_SEATS.find(s=>s.id==='lounge-1')?.seatPoint.y).toBeCloseTo(90.8);});it('all departments can reach the lounge approach without crossing obstacles',()=>{const end=OFFICE_SEATS.find(s=>s.id==='lounge-1');if(!end)throw Error('missing lounge');for(const seat of OFFICE_SEATS){const route=officeRoute(seat.approachPoint,end.approachPoint);if(seat.id===end.id)continue;expect(route.length,seat.id).toBeGreaterThan(0);expect(route.every(p=>walkable(p)),seat.id).toBe(true);}});});
import { yieldPoint,shouldYield } from '@/lib/office-navigation';
describe('agent right of way',()=>{
 it('only the lower-priority agent yields in a head-on jam',()=>{expect(shouldYield('risk',['exec'])).toBe(true);expect(shouldYield('exec',['risk'])).toBe(false);});
 it('side step is free of furniture and bodies, never in a doorway',()=>{const cur={x:50,y:72},next={x:50,y:69},other={x:50,y:68};const q=yieldPoint(cur,next,[other]);expect(q).not.toBeNull();if(!q)return;expect(clearSegment(cur,q)).toBe(true);expect(Math.hypot(q.x-other.x,(q.y-other.y)*5/6)).toBeGreaterThanOrEqual(3.2);});
});
describe('smooth walking',()=>{
 it('rounds a free corner and retains the exact destination',()=>{const end={x:50,y:30};const route=smoothOfficeRoute({x:30,y:50},[{x:50,y:50},end],[]);expect(route.length).toBeGreaterThan(2);expect(route).not.toContainEqual({x:50,y:50});expect(route.at(-1)).toEqual(end);});
 it('keeps the original corner when rounding would cut through furniture',()=>{const start={x:30,y:50},corner={x:50,y:50},end={x:50,y:30};const obstacles=[{x:48.4,y:48,w:.1,h:.1}];expect(clearSegment(start,corner,obstacles)).toBe(true);expect(clearSegment(corner,end,obstacles)).toBe(true);const route=smoothOfficeRoute(start,[corner,end],obstacles);expect(route).toContainEqual(corner);let previous=start;for(const p of route){expect(clearSegment(previous,p,obstacles)).toBe(true);previous=p;}});
 it('bounds turns and follows the shortest direction across the angle seam',()=>{expect(Math.abs(turnToward(0,Math.PI,.05))).toBeLessThanOrEqual(.14);expect(turnToward(Math.PI-.02,-Math.PI+.02,.05)).toBeGreaterThan(Math.PI-.02);expect(turnToward(1,2,0)).toBe(1);});
 it('accelerates and brakes gradually without negative speed',()=>{expect(smoothSpeed(0,2.5,.05)).toBeCloseTo(.2);expect(smoothSpeed(2,0,.05)).toBeCloseTo(1.7);expect(smoothSpeed(.1,0,.05)).toBe(0);});
});
