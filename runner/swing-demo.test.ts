import {test,expect} from 'bun:test';
import {swingDecision} from '../src/lib/swing-demo';
const now=1800000000000;
const signal=()=>({mode:'SWING_DEMO_SIGNALS',at:now,liveOrders:false,signals:[{role:'trend-long',symbol:'BTCUSDT',timeframe:'1h',barCloseAt:now-60000,reference:100,side:1,entry:true,reason:'closed',stopPct:2,targetPct:4,notionalUsd:5,maxMinutes:1440,policyVersion:'swing-closed-v1',experimental:true,liveOrders:false}]});
test('swing entry carries bounded risk and timestamped closed-bar evidence',()=>{
 const d=swingDecision(signal(),'trend-long',{BTCUSDT:100},0,now);expect(d.entry).toBe(true);
 if(d.entry){expect(d.strategy.notional).toBe(5);expect(d.strategy.maxMinutes).toBe(1440);expect(d.evidence.timeframe).toBe('1h')}
});
test('no stale fallback, consumed bar, future data, invalid short or inflated risk',()=>{
 expect(swingDecision(null,'trend-long',{BTCUSDT:100},0,now).entry).toBe(false);
 for(const patch of [{barCloseAt:now+1},{notionalUsd:6},{stopPct:5,targetPct:10,notionalUsd:5},{side:-1},{reference:0},{entry:false},{timeframe:'1m'}]){
  const r=signal();Object.assign(r.signals[0],patch);expect(swingDecision(r,'trend-long',{BTCUSDT:100},0,now).entry).toBe(false);
 }
 expect(swingDecision(signal(),'trend-long',{BTCUSDT:100},now,now).entry).toBe(false);
 expect(swingDecision({...signal(),at:now-180001},'trend-long',{BTCUSDT:100},0,now).entry).toBe(false);
});
test('risk-reduced swing size is preserved',()=>{
 const r=signal();Object.assign(r.signals[0],{notionalUsd:2,stopPct:5,targetPct:10});const d=swingDecision(r,'trend-long',{BTCUSDT:100},0,now);expect(d.entry).toBe(true);if(d.entry)expect(d.strategy.notional).toBe(2);
});
