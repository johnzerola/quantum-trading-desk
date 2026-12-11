import {DEMO_ENTRY_USD} from './demo-entry-size';
import {REPLAY_VERSION,replayExitLevels} from './replay-costs';
/** Bounded paper-only parameter learning. No arbitrary generated code or live orders. */
import {pilotSignal,pilotStrategies,type PilotRole,type ForwardState} from './continuous-demo';
import {technicalEntryGate} from './technical-gate';
import {openPaper,closePaper,netPnlOf,DEFAULT_LIMITS} from './trading';
import {botExit} from './paper-bot';
import type {Candle} from './market';
import type {Operation} from './agents';
import type {TradingStrategy} from './strategies';
export const LEARNING_ROLES=['trend-long','trend-short','breakout'] as const;
export type Learned={replayVersion:string;trialId:string;role:PilotRole;createdAt:number;expiresAt:number;status:'QUALIFIED_PAPER';strategy:TradingStrategy;metrics:{validationNet:number;finalNet:number;benchmarkFinalNet:number;stressedNet:number;validationTrades:number;finalTrades:number;bootstrapLower:number};dataEnd:number};
export type LearningState={enabled:boolean;applied:Record<string,Learned>;lastCheck:number;lastError:string|null};
export const newLearning=():LearningState=>({enabled:false,applied:{},lastCheck:0,lastError:null});
export function learningCandidates(role:typeof LEARNING_ROLES[number]):TradingStrategy[]{
 const forward:ForwardState={enabled:true,slots:[{role,generation:1,agentId:`pilot-v2-${role}-g1`}]};
 const base=pilotStrategies(forward)[0];
 return [[5,20],[12,48],[20,60]].flatMap(([fast,slow])=>[.5,1].map(stop=>({...base,id:`candidate-${role}-${fast}-${slow}-${stop}`,fast,slow,stopLossPct:stop,takeProfitPct:2*stop,maxMinutes:60,notional:DEMO_ENTRY_USD})));
}
export function validLearned(x:Learned,now:number){
 const s=x?.strategy,m=x?.metrics;
 return x?.replayVersion===REPLAY_VERSION&&x?.status==='QUALIFIED_PAPER'&&LEARNING_ROLES.includes(x.role as any)&&typeof x.trialId==='string'&&/^[a-f0-9]{64}$/.test(x.trialId)
  &&Number.isFinite(x.createdAt)&&Number.isFinite(x.expiresAt)&&x.createdAt<=now&&now<=x.expiresAt&&x.expiresAt-x.createdAt<=7*86400000
  &&s&&learningCandidates(x.role as any).some(c=>['kind','side','fast','slow','stopLossPct','takeProfitPct','maxMinutes','notional'].every(k=>(c as any)[k]===(s as any)[k]))
  &&m&&[m.validationNet,m.finalNet,m.stressedNet,m.bootstrapLower].every(v=>Number.isFinite(v)&&v>0)
  &&Number.isFinite(m.benchmarkFinalNet)&&m.finalNet>m.benchmarkFinalNet&&m.validationTrades>=10&&m.finalTrades>=10;
}
/** Conservative OHLC replay: previous closed signal, next-open entry, adverse stop first. */
export function replayPilot(rows:Candle[],contexts:{at:number;[key:string]:any}[],strategy:TradingStrategy,start:number,end:number,costMultiplier=1){
 let op:Operation|null=null;let cooldown=0;const trades:number[]=[];let fees=0;let peak=0,net=0,drawdown=0;
 const fee=.1*costMultiplier,slip=.05*costMultiplier;
 for(let i=start;i<end;i++){
  const c=rows[i],now=c.time*1000;let exited=false;
  if(op){
   let price:number|null=null;let reason='';
   if(now-(op.openedAt??now)>=strategy.maxMinutes*60000){price=c.open;reason='time'}
   const short=op.side==='SHORT',{stop,target}=replayExitLevels(op.entry,op.side,strategy.stopLossPct,strategy.takeProfitPct,fee,slip);
   if(price===null){if(short?c.high>=stop:c.low<=stop){price=short?Math.max(c.open,stop):Math.min(c.open,stop);reason='adverse_stop'}else if(short?c.low<=target:c.high>=target){price=target;reason='target'}}
   if(price!==null){const closed={...op,...closePaper(op,price),status:'closed' as const,closedAt:now,exitReason:reason};const pnl=netPnlOf(closed)??0;trades.push(pnl);fees+=(closed.feeIn??0)+(closed.feeOut??0);net+=pnl;peak=Math.max(peak,net);drawdown=Math.max(drawdown,peak-net);op=null;cooldown=now+60000;exited=true}
  }
  if(!op&&!exited&&now>=cooldown&&i>=200){
   const history=rows.slice(Math.max(0,i-500),i);const d=pilotSignal(history,strategy,0,now,fee,slip);
   let lo=0,hi=contexts.length-1,found=-1;while(lo<=hi){const mid=(lo+hi)>>1;if(contexts[mid].at+14400000<=now){found=mid;lo=mid+1}else hi=mid-1}
   if(d.entry&&found>=0){const technical=contexts[found];const gate=technicalEntryGate({mode:'RESEARCH_ONLY',at:now,reports:[{symbol:'BTCUSDT',technical}]},'BTCUSDT',strategy.side,strategy.takeProfitPct,fee,slip,now);
    if(gate.ok){
     op={id:`replay-${i}`,agentId:strategy.id,symbol:'BTCUSDT',side:strategy.side,status:'open',simulated:true,openedAt:now,...openPaper(c.open,strategy.side,DEMO_ENTRY_USD,{...DEFAULT_LIMITS,feePct:fee,slippagePct:slip}),stopLossPct:strategy.stopLossPct,takeProfitPct:strategy.takeProfitPct,maxHoldMs:strategy.maxMinutes*60000};
     const short=op.side==='SHORT',{stop,target}=replayExitLevels(op.entry,op.side,strategy.stopLossPct,strategy.takeProfitPct,fee,slip);
     const price=(short?c.high>=stop:c.low<=stop)?stop:(short?c.low<=target:c.high>=target)?target:null;
     if(price!==null){const closed={...op,...closePaper(op,price),status:'closed' as const};const pnl=netPnlOf(closed)??0;trades.push(pnl);fees+=(closed.feeIn??0)+(closed.feeOut??0);net+=pnl;peak=Math.max(peak,net);drawdown=Math.max(drawdown,peak-net);op=null;cooldown=now+60000}
    }
   }
  }
 }
 if(op){const closed={...op,...closePaper(op,rows[end-1].close),status:'closed' as const};const pnl=netPnlOf(closed)??0;trades.push(pnl);net+=pnl;fees+=(closed.feeIn??0)+(closed.feeOut??0)}
 return {net,trades,fees,drawdown};
}
export function bootstrapLower(pnls:number[],trials:number,paths=10000){
 if(!pnls.length)return -Infinity;
 let seed=20261208;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const means:number[]=[];const n=pnls.length,block=Math.min(3,Math.max(1,Math.floor(n/3)));
 for(let p=0;p<paths;p++){let sum=0,count=0;while(count<n){const j=Math.floor(random()*n);for(let k=0;k<block&&count<n;k++,count++)sum+=pnls[(j+k)%n]}means.push(sum/n)}
 means.sort((a,b)=>a-b);return means[Math.max(0,Math.floor(paths*.05/Math.max(1,trials)))];
}
export function learnedPilotStrategies(forward:ForwardState,learning:LearningState,now:number){
 return pilotStrategies(forward).map((base,i)=>{const model=learning.applied[forward.slots[i].role];return learning.enabled&&model&&validLearned(model,now)?{...model.strategy,id:`learned-${model.trialId.slice(0,24)}`,name:`Aprendizado paper ${model.role} · ${model.trialId.slice(0,6)}`}:base});
}
export function applyLearningModels(forward:ForwardState,learning:LearningState,raw:any,operations:Operation[],retired:Record<string,{at:number}>,now:number){
 const next:LearningState={...learning,applied:{...learning.applied},lastCheck:now,lastError:null};
 const slots=forward.slots.map(s=>({...s}));const events:{role:string;trialId:string;agentId:string;at:number}[]=[];
 if(!learning.enabled)return {forward,learning,events};
 if(!raw||raw.mode!=='PAPER_LEARNING'||!Number.isFinite(raw.at)||now<raw.at||now-raw.at>3600000||!Array.isArray(raw.models))return {forward,learning:{...next,lastError:'Relatório de aprendizado ausente ou antigo.'},events};
 for(const model of raw.models as Learned[]){
  if(!validLearned(model,now)||next.applied[model.role]?.trialId===model.trialId)continue;
  const slot=slots.find(s=>s.role===model.role);if(!slot||operations.some(o=>o.agentId===slot.agentId&&o.status==='open'))continue;
  if(retired[slot.agentId]){if(now-retired[slot.agentId].at<1800000)continue;slot.generation++;slot.agentId=`pilot-v2-${slot.role}-g${slot.generation}`}
  next.applied[model.role]=model;events.push({role:model.role,trialId:model.trialId,agentId:slot.agentId,at:now});
 }
 return {forward:{...forward,slots},learning:next,events};
}
