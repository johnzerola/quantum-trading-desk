import type {Candle} from './market';
import {replayResearch,walkForwardResearch,SWING_CANDIDATES,researchSignal} from './validated-research';
export type NewsEvent={id:string;title:string;firstSeenAt:number;publishedAt:number|null};
const critical=(title:string)=>/\b(hack|exploit|breach|fraud|collapse|sanctions)\b|golpe|fraude|colapso|sanções/i.test(title);
/** Frozen rule: suspend new entries for 30m following first observation of a critical headline. */
export function newsAllowsEntry(events:NewsEvent[],timeSeconds:number){
 const ms=timeSeconds*1000;
 return !events.some(x=>Number.isFinite(x.firstSeenAt)&&x.firstSeenAt<=ms&&ms-x.firstSeenAt<1800_000
   && x.publishedAt!==null&&Number.isFinite(x.publishedAt)&&x.publishedAt<=x.firstSeenAt+300_000
   && x.firstSeenAt-x.publishedAt<=86400_000&&critical(x.title));
}
export function prefixAudit(rows:Candle[]){
 let checked=0;
 for(let i=80;i<rows.length;i+=Math.max(1,Math.floor(rows.length/40))){
  for(const rule of SWING_CANDIDATES){checked++;if(researchSignal(rows,i,rule)!==researchSignal(rows.slice(0,i+1),i,rule))return {passed:false,checked}}
 }
 return {passed:checked>0,checked,scope:'Signal prefix invariance only; not a complete leakage audit.'};
}
export function compareNewsFilter(rows:Candle[],events:NewsEvent[],step:number,at=Date.now()/1000){
 const research=walkForwardResearch(rows,step,at),chosen=SWING_CANDIDATES.find(r=>r.id===research.final.selected)!;
 const {start,end}=research.final;
 const relevant=events.filter(x=>Number.isFinite(x.firstSeenAt)&&x.firstSeenAt>=rows[start].time*1000&&x.firstSeenAt<at*1000);
 const firstObserved=relevant.length?Math.min(...relevant.map(x=>x.firstSeenAt)):null;
 const coverageBars=firstObserved===null?0:rows.slice(start,end).filter(c=>c.time*1000>=firstObserved).length;
 const comparisons=[1,2,3].map(multiplier=>{
  const baseline=replayResearch(rows,chosen,start,end,.1*multiplier,.05*multiplier);
  const filtered=replayResearch(rows,chosen,start,end,.1*multiplier,.05*multiplier,t=>newsAllowsEntry(events,t));
  return {multiplier,baseline,filtered,deltaNetUsd:filtered.netUsd-baseline.netUsd};
 });
 return {mode:'SHADOW_RESEARCH_ONLY',promotionAllowed:false,selected:chosen.id,stepSeconds:step,
  eventCount:relevant.length,criticalEvents:relevant.filter(x=>critical(x.title)).length,coverageBars,
  status:coverageBars<120?'COLLECTING_HISTORY':'DIAGNOSTIC_ONLY',comparisons,prefixAudit:prefixAudit(rows),
  limitations:['Same train-selected strategy and costs in both arms. No optimization of the news filter.',
   'No news before firstSeenAt is usable. Absence of events does not establish publisher uptime.',
   'No LLM retrospective labels used. Collecting history means no performance conclusion.']};
}
