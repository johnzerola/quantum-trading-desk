import {test,expect} from 'bun:test';
import {rangeDecision,fiveMinuteBars} from '../src/lib/range-pilot';
import {technicalEntryGate} from '../src/lib/technical-gate';
import {withRangePilots,newForward,pilotStrategies} from '../src/lib/continuous-demo';
const now=1800000000000;
const fixture=()=>Array.from({length:61},(_,i)=>{const close=i===59?95:i===60?96:100+(i%2?1:-1);return {time:now/1000-(61-i)*300,open:close,high:close+1,low:close-1,close,volume:10}});
test('range requires confirmed excursion, enough room after costs, and completed bars',()=>{
 const rows=fixture(),r=rangeDecision(rows,'LONG',.1,.05,now);expect(r.entry).toBe(true);
 expect(r.targetPct).toBeGreaterThan(.9);expect(r.stopPct).toBeLessThanOrEqual(2);
 expect(rangeDecision([...rows,{...rows[60],time:now/1000,close:200}],'LONG',.1,.05,now)).toEqual(r);
 expect(rangeDecision(rows,'SHORT',.1,.05,now).entry).toBe(false);
 expect(rangeDecision(rows,'LONG',1,1,now).entry).toBe(false);
 expect(rangeDecision(rows,'LONG',.1,.05,now+700000).entry).toBe(false);
 rows[60].close=94;expect(rangeDecision(rows,'LONG',.1,.05,now).entry).toBe(false);
});
test('incomplete five-minute groups never become candles',()=>{
 const start=Math.floor(now/1000/300)*300-300;
 const rows=Array.from({length:5},(_,i)=>({time:start+i*60,open:100,high:101,low:99,close:100,volume:1}));
 expect(fiveMinuteBars(rows,now)).toHaveLength(1);expect(fiveMinuteBars(rows.slice(1),now)).toHaveLength(0);
 expect(fiveMinuteBars([...rows,rows[0]],now)).toHaveLength(0);
});
test('range and trend gates separate regimes instead of removing risk',()=>{
 const raw={mode:'RESEARCH_ONLY',at:now,reports:[{symbol:'BTCUSDT',technical:{at:now-14400000,close:95,ema20:96,ema50:97,ema200:100,adx:14,rsi:50,atrPct:1,volumeRatio:.9}}]};
 expect(technicalEntryGate(raw,'BTCUSDT','LONG',1,.1,.05,now,'range').ok).toBe(true);
 expect(technicalEntryGate(raw,'BTCUSDT','LONG',1,.1,.05,now,'trend').ok).toBe(false);
 raw.reports[0].technical.adx=25;expect(technicalEntryGate(raw,'BTCUSDT','LONG',1,.1,.05,now,'range').ok).toBe(false);
});
test('upgrade is idempotent with at most five pilots, each US$20',()=>{
 const f=withRangePilots(withRangePilots(newForward()));expect(f.slots).toHaveLength(5);
 expect(pilotStrategies(f).every(s=>s.notional===20)).toBe(true);
});
