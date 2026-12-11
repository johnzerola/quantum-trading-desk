import {test,expect} from 'bun:test';
import {pilotOpportunities} from '../src/lib/pilot-opportunities';
import {newForward,pilotStrategies} from '../src/lib/continuous-demo';
const now=1800000000000;
const bars=()=>Array.from({length:120},(_,i)=>({time:now/1000-(120-i)*60,open:100+i*.1,high:100+i*.1+.05,low:100+i*.1-.05,close:100+i*.1,volume:100}));
const technical={at:now-14400000,close:120,ema20:115,ema50:110,ema200:100,adx:30,atrPct:1,volumeRatio:1,rsi:50};
const context={mode:'RESEARCH_ONLY',at:now,reports:['BTCUSDT','ETHUSDT'].map(symbol=>({symbol,technical}))};
const s=pilotStrategies(newForward())[0];
test('can find ETH when BTC has no valid bars without weakening signal or technical gates',()=>{
 const r=pilotOpportunities({ETHUSDT:bars()},{BTCUSDT:120,ETHUSDT:120},context,s,0,now,.1,.05);
 expect(r.selected?.symbol).toBe('ETHUSDT');expect(r.checks[0].entry).toBe(false);
});
test('lower existing exposure wins; never exceeds one selected opportunity',()=>{
 const r=pilotOpportunities({BTCUSDT:bars(),ETHUSDT:bars()},{BTCUSDT:120,ETHUSDT:120},context,s,0,now,.1,.05,{BTCUSDT:20});
 expect(r.selected?.symbol).toBe('ETHUSDT');
});
test('missing context, prices, cooldown and learned BTC-only scope remain enforced',()=>{
 expect(pilotOpportunities({ETHUSDT:bars()},{ETHUSDT:120},null,s,0,now,.1,.05).selected).toBeNull();
 expect(pilotOpportunities({ETHUSDT:bars()},{},context,s,0,now,.1,.05).selected).toBeNull();
 expect(pilotOpportunities({ETHUSDT:bars()},{ETHUSDT:120},context,s,now,now,.1,.05).selected).toBeNull();
 const r=pilotOpportunities({ETHUSDT:bars()},{ETHUSDT:120},context,{...s,id:'learned-abc'},0,now,.1,.05);
 expect(r.selected).toBeNull();expect(r.checks).toHaveLength(1);
});
