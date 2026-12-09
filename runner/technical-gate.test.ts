import {test,expect} from 'bun:test';
import {technicalEntryGate} from '../src/lib/technical-gate';
const now=1800000000000;
const raw={mode:'RESEARCH_ONLY',at:now,reports:[{symbol:'BTCUSDT',technical:{at:now-4*3600_000,close:120,ema20:115,ema50:110,ema200:100,adx:25,atrPct:1,volumeRatio:1}}]};
test('entry veto rejects wrong trend, expensive targets and stale context',()=>{
 expect(technicalEntryGate(raw,'BTCUSDT','LONG',1,.1,.05,now).ok).toBe(true);
 expect(technicalEntryGate(raw,'BTCUSDT','LONG',.9,.1,.05,now).ok).toBe(true);
 expect(technicalEntryGate(raw,'BTCUSDT','SHORT',1,.1,.05,now).ok).toBe(false);
 expect(technicalEntryGate(raw,'BTCUSDT','LONG',.6,.1,.05,now).ok).toBe(false);
 expect(technicalEntryGate(raw,'ETHUSDT','LONG',1,.1,.05,now).ok).toBe(false);
 expect(technicalEntryGate(raw,'BTCUSDT','LONG',1,.1,.05,now+9*3600_000).ok).toBe(false);
 expect(technicalEntryGate(null,'BTCUSDT','LONG',1,.1,.05,now).ok).toBe(false);
});
