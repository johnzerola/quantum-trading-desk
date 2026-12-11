import {REPLAY_VERSION} from '../src/lib/replay-costs';
/** Autonomous, bounded PAPER_ONLY research. History and trials are never deleted. */
import {Database} from 'bun:sqlite';
import {mkdirSync,writeFileSync,renameSync,appendFileSync,openSync,fsyncSync,closeSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {STATE_DIR,FEED_DIR} from './paths';
import {LEARNING_ROLES,learningCandidates,replayPilot,bootstrapLower,type Learned} from '../src/lib/paper-learning';
import type {Candle} from '../src/lib/market';
mkdirSync(STATE_DIR,{recursive:true});mkdirSync(FEED_DIR,{recursive:true});
const registry=new Database(join(STATE_DIR,'paper-learning.sqlite'),{create:true});
registry.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS trials(id TEXT PRIMARY KEY,at INTEGER NOT NULL,dataEnd INTEGER NOT NULL,payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS watermark(id INTEGER PRIMARY KEY CHECK(id=1),dataEnd INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS models(id TEXT PRIMARY KEY,role TEXT NOT NULL,createdAt INTEGER NOT NULL,payload TEXT NOT NULL);');
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
function publish(report:unknown){const target=join(FEED_DIR,'paper-learning.json'),tmp=target+'.tmp';const f=openSync(tmp,'w');try{writeFileSync(f,JSON.stringify(report));fsyncSync(f)}finally{closeSync(f)}renameSync(tmp,target)}
const now=Date.now();
try{
 const history=new Database(join(STATE_DIR,'learning-history.sqlite'),{readonly:true});
 const rows=history.query("SELECT time,open,high,low,close,volume FROM bars WHERE symbol='BTCUSDT' ORDER BY time DESC LIMIT 64800").all().reverse() as Candle[];
 const contexts=(history.query("SELECT payload FROM contexts WHERE symbol='BTCUSDT' ORDER BY time").all() as {payload:string}[]).map(x=>JSON.parse(x.payload));history.close();
 if(rows.length<14400||contexts.length<200)throw Error('WAITING_HISTORY: requires at least ten days of closed 1m bars and causal 4h context');
 if(rows.some((c,i)=>![c.time,c.open,c.high,c.low,c.close,c.volume].every(Number.isFinite)||Math.min(c.open,c.high,c.low,c.close)<=0||c.volume<0||c.high<Math.max(c.open,c.close)||c.low>Math.min(c.open,c.close)||(i>0&&c.time-rows[i-1].time!==60)))throw Error('Invalid or gapped historical candles');
 const end=rows.at(-1)!.time+60;if(end*1000>now||now-end*1000>180000)throw Error('Closed history stale; no optimization/promotion');
 const previous=(registry.query('SELECT dataEnd FROM watermark WHERE id=1').get() as {dataEnd:number}|null)?.dataEnd??0;
 const finalStart=Math.max(Math.floor(rows.length*.8)+120,rows.findIndex(c=>c.time>previous)+120);
 const models=()=>((registry.query('SELECT payload FROM models ORDER BY createdAt').all() as {payload:string}[]).map(x=>JSON.parse(x.payload)) as Learned[]);
 const latest=()=>Object.values(Object.fromEntries(models().map(m=>[m.role,m])));
 if(previous&&end-previous<86400||finalStart<0||rows.length-finalStart<1440){publish({mode:'PAPER_LEARNING',at:now,status:'WAITING_NEW_FINAL_WINDOW',nextFinalAt:(previous+86400)*1000,automaticPaperPromotion:true,liveOrders:false,models:latest()});process.exit(0)}
 const trainEnd=Math.floor(rows.length*.55),validationStart=trainEnd+120,validationEnd=Math.floor(rows.length*.8);
 const trialId=sha(JSON.stringify({version:REPLAY_VERSION,rows,contexts,trainEnd,validationStart,validationEnd,finalStart,feePct:.1,slippagePct:.05}));
 // Reserve the final window BEFORE inspecting outcomes, so a crash cannot cause repeated peeking.
 registry.transaction(()=>{registry.query('INSERT INTO trials VALUES(?,?,?,?)').run(trialId,now,end,JSON.stringify({status:'STARTED',trainEnd,validationStart,validationEnd,finalStart}));registry.query('INSERT INTO watermark VALUES(1,?) ON CONFLICT(id) DO UPDATE SET dataEnd=excluded.dataEnd').run(end)})();
 const count=(registry.query('SELECT count(*) n FROM trials').get() as {n:number}).n;
 const trials:unknown[]=[];const approved:Learned[]=[];
 const wallet=new Database(join(STATE_DIR,'paper-state.json.sqlite'),{readonly:true});
 const walletSnapshot=wallet.query('SELECT payload FROM snapshots ORDER BY sequence DESC LIMIT 1').get() as {payload:string};wallet.close();
 const walletState=JSON.parse(walletSnapshot.payload),operations=walletState.operations as any[];
 for(const role of LEARNING_ROLES){
  const ranked=learningCandidates(role).map(strategy=>({strategy,train:replayPilot(rows,contexts,strategy,500,trainEnd)})).sort((a,b)=>(b.train.trades.length>=30?b.train.net-b.train.drawdown:-1e9)-(a.train.trades.length>=30?a.train.net-a.train.drawdown:-1e9));
  const chosen=ranked[0],validation=replayPilot(rows,contexts,chosen.strategy,validationStart,validationEnd),final=replayPilot(rows,contexts,chosen.strategy,finalStart,rows.length),stress=replayPilot(rows,contexts,chosen.strategy,finalStart,rows.length,2);
  const lower=bootstrapLower(final.trades,18*count);
  const incumbentId=walletState.forward?.slots?.find((s:any)=>s.role===role)?.agentId;
  const incumbent=walletState.strategies.find((s:any)=>s.id===walletState.assignments[incumbentId])??chosen.strategy;
  const benchmarkValidation=replayPilot(rows,contexts,incumbent,validationStart,validationEnd),benchmarkFinal=replayPilot(rows,contexts,incumbent,finalStart,rows.length);
  const previousModels=models().filter(m=>m.role===role&&['kind','side','fast','slow','stopLossPct','takeProfitPct','maxMinutes'].every(k=>(m.strategy as any)[k]===(chosen.strategy as any)[k]));
  const punished=previousModels.some(m=>{const ops=operations.filter(o=>o.strategyId===`learned-${m.trialId.slice(0,24)}`&&o.status==='closed').sort((a,b)=>b.closedAt-a.closedAt);return ops.length>=3&&ops.slice(0,3).every(o=>((o.exit-o.entry)*o.quantity*(o.side==='LONG'?1:-1)-(o.feeIn??0)-(o.feeOut??0))<0)&&now-ops[0].closedAt<7*86400000});
  const qualify=chosen.train.trades.length>=30&&chosen.train.net>0&&validation.trades.length>=10&&validation.net>Math.max(0,benchmarkValidation.net)&&final.trades.length>=10&&final.net>Math.max(0,benchmarkFinal.net)&&stress.trades.length>=10&&stress.net>0&&lower>0&&!punished;
  const metrics={validationNet:validation.net,finalNet:final.net,benchmarkFinalNet:benchmarkFinal.net,stressedNet:stress.net,validationTrades:validation.trades.length,finalTrades:final.trades.length,bootstrapLower:Number.isFinite(lower)?lower:null};
  trials.push({role,candidates:ranked.map(r=>({strategy:r.strategy,trainNet:r.train.net,trainTrades:r.train.trades.length})),chosen:chosen.strategy,metrics,quarantinedAfterLiveLosses:punished,status:qualify?'QUALIFIED_PAPER':'REJECTED'});
  if(qualify){const model:Learned={replayVersion:REPLAY_VERSION,trialId:sha(trialId+role),role,status:'QUALIFIED_PAPER',createdAt:now,expiresAt:now+7*86400000,strategy:chosen.strategy,metrics:{...metrics,bootstrapLower:lower},dataEnd:end};registry.query('INSERT INTO models VALUES(?,?,?,?)').run(model.trialId,role,now,JSON.stringify(model));approved.push(model)}
 }
 const result={mode:'PAPER_LEARNING',at:now,status:approved.length?'CANDIDATES_QUALIFIED':'NO_CANDIDATE_PASSED',trialId,automaticPaperPromotion:true,liveOrders:false,
  data:{bars:rows.length,first:rows[0].time,end,sha256:sha(JSON.stringify(rows)),stepSeconds:60},split:{trainEnd,validationStart,validationEnd,finalStart,embargoBars:120},trials,
  bootstrap:{paths:10000,correctionTrials:18*count},models:latest(),limitations:['Bounded parameter optimization, not LLM training or general intelligence.','Hypothetical adverse-first OHLC fills, no queue/funding/market impact.','Historical thresholds do not guarantee future profit.','QuantLab remains a separate original-rule paper experiment and its research is not promoted by this learner.']};
 registry.query('UPDATE trials SET payload=? WHERE id=?').run(JSON.stringify(result),trialId);
 appendFileSync(join(STATE_DIR,'paper-learning-events.jsonl'),JSON.stringify({at:now,trialId,status:result.status,approved:approved.map(m=>m.trialId)})+'\n');
 publish(result);console.log(JSON.stringify({trialId,status:result.status,roles:trials}));
}catch(error){publish({mode:'PAPER_LEARNING',at:now,status:'BLOCKED',error:error instanceof Error?error.message:String(error),automaticPaperPromotion:false,liveOrders:false,models:[]});console.error(String(error));process.exitCode=1}
finally{registry.close()}
