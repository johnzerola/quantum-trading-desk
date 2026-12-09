import {test,expect} from 'bun:test';
import {council,newTeam} from '../src/lib/team-council';
import type {Operation} from '../src/lib/agents';
const op=(id:string,pnl:number,i:number):Operation=>({id:String(i),agentId:id,symbol:'BTCUSDT',side:'LONG',status:'closed',entry:100,exit:100+pnl,quantity:1,simulated:true,closedAt:i});
test('three net losses retire permanently; open positions are unchanged',()=>{const ops=[op('a',-1,1),op('a',-1,2),op('a',-1,3)];const r=council(ops,['a','b'],newTeam(),1000);expect(r.active).toEqual(['b']);expect(r.state.retired.a.losses).toBe(3);const again=council(ops,['a','b'],r.state,1001);expect(again.state.messages.length).toBe(r.state.messages.length);expect(ops.length).toBe(3);});
test('win resets loss streak, five slots and reserve enforced',()=>{const ops=[op('a',-1,1),op('a',1,2),op('a',-1,3)];const r=council(ops,['a','b','c','d','e','f','g'],newTeam(),1000);expect(r.scores[0].lossStreak).toBe(1);expect(r.active.length).toBe(5);expect(r.reserve.length).toBe(2);expect(r.candidates).toEqual([]);});
test('positive small sample is not a validated leader',()=>{const r=council([op('a',10,1)],['a'],newTeam(),400000);expect(r.leaders).toEqual([]);expect(r.state.messages[0].kind).toBe('research_brief');});
