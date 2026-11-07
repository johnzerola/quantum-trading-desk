import { describe,it,expect } from 'vitest';
import { officeRoute,walkable,nearestWalkable } from '@/lib/office-navigation';
import { initialAnimation,stepAnimation,TRANSITION_SECONDS,canAdvance } from '@/lib/office-animation';
import { OFFICE_SEATS,reserveSeat,tradingSeat,agentTradeSummary } from '@/lib/office-state';
import type { Agent,Operation } from '@/lib/agents';
describe('office navigation and animation',()=>{
 it('routes across departments using only accessible cells',()=>{const route=officeRoute({x:10,y:30},{x:90,y:85});expect(route.length).toBeGreaterThan(20);expect(route.every(p=>walkable(p))).toBe(true);expect(route.at(-1)).toEqual(nearestWalkable({x:90,y:85}));});
 it('moves targets inside furniture to a free approach',()=>{expect(walkable({x:70,y:14})).toBe(false);expect(walkable(nearestWalkable({x:70,y:14}))).toBe(true);});
 it('reserves each chair exclusively and never wraps trading seats',()=>{const used=new Map<string,string>();const a=reserveSeat('a','trading',used);const b=reserveSeat('b','trading',used);expect(a?.id).not.toBe(b?.id);expect(reserveSeat('c','trading',used)).toBeUndefined();expect(tradingSeat(2)).toBeUndefined();});
 it('provides accessible approach and exit points for every seat',()=>{for(const s of OFFICE_SEATS){expect(walkable(s.approachPoint),s.id).toBe(true);expect(walkable(s.exitPoint),s.id).toBe(true);}});
 it('stands up fully before walking from a seated state',()=>{let m=initialAnimation();for(let i=0;i<20;i++)m=stepAnimation(m,.05,false,true,'work');expect(m.seated).toBe(1);m=stepAnimation(m,.1,true,false,'work');expect(m.state).toBe('STANDING_UP');expect(m.seated).toBeGreaterThan(0);for(let i=0;i<20;i++)m=stepAnimation(m,.05,true,false,'work');expect(m.state).toBe('WALKING');expect(m.seated).toBe(0);expect(TRANSITION_SECONDS).toBe(.65);});
 it('prevents approaching another standing character closer than the body gap',()=>{expect(canAdvance({x:0,y:0},{x:1,y:0},[{x:3,y:0}])).toBe(false);});
 it('office labels use net registered P&L, not a fictitious gross result',()=>{const a:Agent={id:'a',name:'A',role:'',emoji:'',task:'',status:'idle',hits:0,misses:0,pos:{x:10,y:30}};const op:Operation={id:'1',agentId:'a',symbol:'BTCUSDT',side:'LONG',status:'closed',entry:100,exit:110,quantity:2,feeIn:1,feeOut:1,simulated:true};expect(agentTradeSummary(a,[op],{}).pnl).toBe(18);});
});