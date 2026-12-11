import {REPLAY_VERSION} from '../src/lib/replay-costs';
import {test,expect} from 'bun:test';
import {learningCandidates,validLearned,bootstrapLower,replayPilot,newLearning,learnedPilotStrategies,applyLearningModels,type Learned} from '../src/lib/paper-learning';
import {newForward} from '../src/lib/continuous-demo';
const now=1800000000000;
const model=():Learned=>({replayVersion:REPLAY_VERSION,trialId:'a'.repeat(64),role:'trend-long',createdAt:now,expiresAt:now+86400000,status:'QUALIFIED_PAPER',strategy:learningCandidates('trend-long')[0],metrics:{validationNet:1,finalNet:1,benchmarkFinalNet:0,stressedNet:1,validationTrades:10,finalTrades:10,bootstrapLower:.01},dataEnd:now/1000});
test('only bounded, cost-tested, sufficiently sampled, current paper models qualify',()=>{
 expect(validLearned(model(),now)).toBe(true);
 for(const m of [{...model(),expiresAt:now-1},{...model(),metrics:{...model().metrics,stressedNet:-1}},{...model(),metrics:{...model().metrics,finalTrades:2}},{...model(),strategy:{...model().strategy,notional:1000}}])expect(validLearned(m,now)).toBe(false);
});
test('learning never enables execution and preserves independently assigned roles',()=>{
 const f=newForward(),l=newLearning();l.applied['trend-long']=model();expect(learnedPilotStrategies(f,l,now)[0].id).not.toStartWith('learned-');l.enabled=true;expect(learnedPilotStrategies(f,l,now)[0].id).toStartWith('learned-');expect(f.enabled).toBe(false);
});
test('bootstrap reproducible, losses rejected, search correction conservative',()=>{
 expect(bootstrapLower(Array(20).fill(-.1),18,1000)).toBeLessThan(0);
 expect(bootstrapLower([1,-1,2,-1,1,0],18,1000)).toBe(bootstrapLower([1,-1,2,-1,1,0],18,1000));
 expect(bootstrapLower([1,-1,2,-1,1,0],180,1000)).toBeLessThanOrEqual(bootstrapLower([1,-1,2,-1,1,0],18,1000));
});
test('future 4h context cannot authorize a historical entry; flat series earns no invented trades',()=>{
 const rows=Array.from({length:500},(_,i)=>({time:now/1000+i*60,open:100,high:101,low:99,close:100,volume:10}));
 expect(replayPilot(rows,[],learningCandidates('trend-long')[0],200,500).trades).toEqual([]);
 expect(replayPilot(rows,[{at:now+86400000}],learningCandidates('trend-long')[0],200,500).net).toBe(0);
});
test('promotion is idempotent, authorized paper only and waits for positions to close',()=>{
 const f=newForward(),l={...newLearning(),enabled:true},raw={mode:'PAPER_LEARNING',at:now,models:[model()]};
 const applied=applyLearningModels(f,l,raw,[],{},now);expect(applied.events).toHaveLength(1);expect(applied.forward.enabled).toBe(false);
 expect(applyLearningModels(applied.forward,applied.learning,raw,[],{},now).events).toHaveLength(0);
 expect(applyLearningModels(f,newLearning(),raw,[],{},now).events).toHaveLength(0);
 expect(applyLearningModels(f,l,raw,[{agentId:f.slots[0].agentId,status:'open'} as any],{},now).events).toHaveLength(0);
 expect(applyLearningModels(f,l,{...raw,at:now-3600001},[],{},now).events).toHaveLength(0);
});
test('retired model requires new qualification and cooldown; history is untouched',()=>{
 const f=newForward(),l={...newLearning(),enabled:true},id=f.slots[0].agentId,raw={mode:'PAPER_LEARNING',at:now,models:[model()]};
 const retired={[id]:{at:now-1000}};expect(applyLearningModels(f,l,raw,[],retired,now).events).toHaveLength(0);
 retired[id].at=now-1800001;const r=applyLearningModels(f,l,raw,[],retired,now);expect(r.forward.slots[0].generation).toBe(2);expect(retired[id]).toBeDefined();expect(f.slots[0].generation).toBe(1);
});
test('replay accounts adverse stop in entry candle without using future 4h context',()=>{
 const rows=Array.from({length:501},(_,i)=>({time:now/1000+i*60,open:100+i*.02,high:100+i*.02+.01,low:100+i*.02-.01,close:100+i*.02,volume:100}));
 rows[500].low=100;
 const context={at:now+500*60000-14400000,close:110,ema20:109,ema50:108,ema200:100,adx:30,atrPct:1,volumeRatio:1,rsi:50};
 const result=replayPilot(rows,[context],learningCandidates('trend-long').find(s=>s.takeProfitPct===2)!,500,501);
 expect(result.trades).toHaveLength(1);expect(result.net).toBeCloseTo(-.05,10);
});

test('legacy replay models cannot be promoted',()=>{expect(validLearned({...model(),replayVersion:'legacy'},now)).toBe(false)});
