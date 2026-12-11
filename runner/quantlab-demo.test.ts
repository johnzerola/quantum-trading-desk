import {test,expect} from 'bun:test';
import {newQuantlabDemo,selectQuantlab,scheduleQuantlab,quantlabDecision,quantlabExit,QUANTLAB_CANDIDATES} from '../src/lib/quantlab-demo';
const now=1800000000000,id=QUANTLAB_CANDIDATES[0];
const valid=()=>({at:now,mode:'PAPER_CANDIDATE_SIGNALS',liveOrders:false,signals:[{id,symbol:'BTCUSDT',strategy:'bollinger_meanrev',timeframe:'15m',barCloseAt:now-10000,side:1,reference:100,stopPct:1,targetPct:2,regime:'range'}]});
test('two slots rotate to unretired reserve without resetting losses or duplicating candidates',()=>{
 const old=newQuantlabDemo(),retired={[old.selected[0]]:{at:now}};const next=selectQuantlab(old,retired);
 expect(next.selected).toHaveLength(2);expect(new Set(next.selected).size).toBe(2);expect(next.selected.includes(old.selected[0])).toBe(false);
 expect(selectQuantlab(next,Object.fromEntries(QUANTLAB_CANDIDATES.map(x=>[x,{}]))).selected).toEqual([]);
});
test('fresh QuantLab signal converts to bounded demo strategy; no historical replay',()=>{
 const d=quantlabDecision(valid(),id,100,0,now);expect(d.entry).toBe(true);
 if(d.entry&&'strategy'in d){expect(d.strategy.notional).toBe(5);expect(d.strategy.side).toBe('LONG');expect(d.symbol).toBe('BTCUSDT')}
 expect(quantlabDecision(valid(),id,100,now,now).entry).toBe(false);
 expect(quantlabDecision(valid(),id,100,0,now+180001).entry).toBe(false);
});
test('reject malformed, future, open-bar, no-signal and excessive-cost-risk inputs',()=>{
 for(const change of [{side:0},{stopPct:NaN},{targetPct:.3},{barCloseAt:now+1},{symbol:'ETHUSDT'},{reference:0}]){
  const r=valid();Object.assign(r.signals[0],change);expect(quantlabDecision(r,id,100,0,now).entry).toBe(false);
 }
 expect(quantlabDecision(valid(),id,105,0,now).entry).toBe(false);
 expect(quantlabDecision({...valid(),liveOrders:true},id,100,0,now).entry).toBe(false);
 expect(quantlabDecision({...valid(),at:now+1},id,100,0,now).entry).toBe(false);
});
test('strategy exit uses only fresh signals closed after entry; stops remain native',()=>{
 const r=valid();r.signals[0].side=0;
 expect(quantlabExit(r,id,'LONG',now-20000,now)).toBe('quantlab_closed_bar_exit');
 expect(quantlabExit(r,id,'LONG',now,now)).toBeNull();
 expect(quantlabExit(r,id,'LONG',now-20000,now+180001)).toBeNull();
});
test('scheduler fills only two seats, preserves open positions and admits ready reserves',()=>{
 const s=newQuantlabDemo(),ready=QUANTLAB_CANDIDATES.slice(4,8);
 expect(scheduleQuantlab(s,{},ready,[s.selected[0]]).selected).toEqual([s.selected[0],ready[0]]);
 expect(scheduleQuantlab(s,{[ready[0]]:{}},ready,[]).selected).toEqual(ready.slice(1,3));
});
test('swing risk overlay is fail-closed and preserves original stop with reduced notional',()=>{
 const r=valid();Object.assign(r.signals[0],{timeframe:'4h',stopPct:8,targetPct:16});
 expect(quantlabDecision(r,id,100,0,now).entry).toBe(false);
 Object.assign(r.signals[0],{riskValidation:{status:'PASSED_CAUSAL_COST_STRESS',at:now}});
 const d=quantlabDecision(r,id,100,0,now);
 expect(d.entry).toBe(true);
 if(d.entry&&'strategy'in d){expect(d.strategy.notional).toBeGreaterThan(0);expect(d.strategy.notional).toBeLessThan(3);expect(d.strategy.stopLossPct).toBe(8)}
 Object.assign(r.signals[0],{riskValidation:{status:'PASSED_CAUSAL_COST_STRESS',at:now-86400001}});
 expect(quantlabDecision(r,id,100,0,now).entry).toBe(false);
});
test('qualified challenger uses reduced tested risk and version-bound exits',()=>{
 const r=valid();Object.assign(r.signals[0],{challengerVersion:'a'.repeat(64),originalSide:-1});
 const d=quantlabDecision(r,id,100,0,now);expect(d.entry).toBe(true);
 if(d.entry&&'strategy'in d){expect(d.strategy.notional).toBeLessThan(20);expect(d.strategy.id).toContain('@')}
 expect(quantlabExit(r,id,'LONG',now-20000,now)).toBe('quantlab_closed_bar_exit');
 expect(quantlabExit(r,id,'LONG',now-20000,now,'b'.repeat(64))).toBeNull();
 expect(quantlabExit(r,id,'LONG',now-20000,now,'a'.repeat(64))).toBeNull();
});
