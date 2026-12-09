import {test,expect} from 'bun:test';
import {newForward,rotatePilots,pilotStrategies,resumePaper,pilotSignal,pilotBudgetAllows} from '../src/lib/continuous-demo';
test('rotation waits 30 minutes, keeps old retirement/history, and creates versioned candidates',()=>{
 const f=newForward();f.enabled=true;const old=f.slots[0].agentId,retired={[old]:{at:1000}};
 expect(rotatePilots(f,retired,1001).slots[0].agentId).toBe(old);
 const next=rotatePilots(f,retired,1801000);expect(next.slots[0].generation).toBe(2);
 expect(f.slots[0].agentId).toBe(old);expect(retired[old].at).toBe(1000);
 expect(pilotStrategies(next).every(s=>s.notional<=20)).toBe(true);
});
test('resume requires saved authorization, experimental mode, policy and writable paper deployment',()=>{
 expect(resumePaper(true,true,true,false)).toBe(true);
 for(const args of [[false,true,true,false],[true,false,true,false],[true,true,false,false],[true,true,true,true]])
  expect(resumePaper(...args as [boolean,boolean,boolean,boolean])).toBe(false);
});
test('pilot refuses stale candles and never invents an entry',()=>{
 const strategy=pilotStrategies(newForward())[0];expect(pilotSignal([],strategy,0,1800000000000).entry).toBe(false);
 const now=1800000000000,rows=Array.from({length:100},(_,i)=>({time:now/1000-(101-i)*60,open:100,high:101,low:99,close:100,volume:10}));
 expect(pilotSignal(rows,strategy,0,now).entry).toBe(false);
 expect(pilotSignal(rows,strategy,0,now+300000).entry).toBe(false);
});
test('pilot can enter a confirmed trend, ignores unfinished bar and respects cooldown/budget',()=>{
 const now=1800000000000,strategy=pilotStrategies(newForward())[0];
 const rows=Array.from({length:100},(_,i)=>({time:now/1000-(101-i)*60,open:100+i,high:101+i,low:99+i,close:100.5+i,volume:10}));
 expect(pilotSignal(rows,strategy,0,now).entry).toBe(true);
 expect(pilotSignal([...rows,{...rows[99],time:now/1000,close:1}],strategy,0,now)).toEqual(pilotSignal(rows,strategy,0,now));
 expect(pilotSignal(rows,strategy,now-30000,now).entry).toBe(false);
 expect(pilotBudgetAllows(-2.99)).toBe(true);expect(pilotBudgetAllows(-3)).toBe(false);expect(pilotBudgetAllows(NaN)).toBe(false);
});
