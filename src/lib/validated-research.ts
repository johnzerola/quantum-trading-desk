/** Original research adapter: causal signals, next-open replay, temporal experiments. No orders. */
import type {Candle} from './market';
import {returnRisk} from './portfolio-guard';
export type ResearchRule={id:string;family:'trend'|'breakout'|'momentum';fast:number;slow:number;atr:number;stopAtr:number;targetAtr:number;maxBars:number};
export const SWING_CANDIDATES:ResearchRule[]=[
 {id:'trend-10-30',family:'trend',fast:10,slow:30,atr:14,stopAtr:2,targetAtr:3,maxBars:10},
 {id:'trend-20-60',family:'trend',fast:20,slow:60,atr:14,stopAtr:2,targetAtr:3,maxBars:10},
 {id:'breakout-20',family:'breakout',fast:10,slow:20,atr:14,stopAtr:2,targetAtr:3,maxBars:10},
 {id:'breakout-55',family:'breakout',fast:20,slow:55,atr:14,stopAtr:2,targetAtr:3,maxBars:10},
 {id:'momentum-20',family:'momentum',fast:20,slow:60,atr:14,stopAtr:2,targetAtr:3,maxBars:10},
];
export function validateBars(rows:Candle[],step:number,at=Date.now()/1000){
 if(rows.length<100 || !Number.isFinite(step)||step<=0)throw Error('Insufficient data or invalid timeframe');
 for(let i=0;i<rows.length;i++){
  const c=rows[i];if(![c.time,c.open,c.high,c.low,c.close,c.volume].every(Number.isFinite)||Math.min(c.open,c.high,c.low,c.close)<=0||c.volume<0||c.high<Math.max(c.open,c.close)||c.low>Math.min(c.open,c.close)||c.low>c.high)throw Error('Invalid OHLCV');
  if(i && c.time-rows[i-1].time!==step)throw Error('Gap or duplicate candle');
  if(c.time+step>at)throw Error('Unclosed candle');
 }
}
function avg(rows:Candle[],i:number,n:number){return rows.slice(i-n+1,i+1).reduce((s,c)=>s+c.close,0)/n}
export function pastAtr(rows:Candle[],i:number,n=14){
 if(i<n)return NaN;let sum=0;for(let k=i-n+1;k<=i;k++)sum+=Math.max(rows[k].high-rows[k].low,Math.abs(rows[k].high-rows[k-1].close),Math.abs(rows[k].low-rows[k-1].close));return sum/n;
}
export function researchSignal(rows:Candle[],i:number,r:ResearchRule){
 if(i<Math.max(r.slow,r.atr))return false;
 if(r.family==='trend')return avg(rows,i,r.fast)>avg(rows,i,r.slow);
 if(r.family==='breakout')return rows[i].close>Math.max(...rows.slice(i-r.slow,i).map(c=>c.high));
 return rows[i].close/rows[i-r.fast].close>1 && rows[i].close>avg(rows,i,r.slow);
}
export function replayResearch(rows:Candle[],rule:ResearchRule,start:number,end:number,feePct=.1,slippagePct=.05,allowEntry:(signalTime:number)=>boolean=()=>true){
 if(start<Math.max(rule.slow,rule.atr)+1||end<=start||end>rows.length||feePct<0||slippagePct<0||![feePct,slippagePct].every(Number.isFinite))throw Error('Invalid replay window/costs');
 const fee=feePct/100,slip=slippagePct/100,capital=10000,notional=1000;
 let cash=capital,peak=capital,dd=0;let p:null|{qty:number;entry:number;stop:number;target:number;bar:number;cost:number}=null;
 const trades:{entryBar:number;exitBar:number;pnl:number;reason:string}[]=[];const equity:number[]=[];
 function close(px:number,i:number,reason:string){if(!p)return;const proceeds=p.qty*px*(1-slip)*(1-fee);cash+=proceeds;trades.push({entryBar:p.bar,exitBar:i,pnl:proceeds-p.cost,reason});p=null;}
 for(let i=start;i<end;i++){
  const c=rows[i];let exited=false;
  if(p && (!researchSignal(rows,i-1,rule)||i-p.bar>=rule.maxBars)){close(c.open,i,'previous_signal_or_time');exited=true;}
  if(!p&&!exited&&researchSignal(rows,i-1,rule)&&allowEntry(rows[i].time)){
   const entry=c.open*(1+slip),atr=pastAtr(rows,i-1,rule.atr);if(atr>0&&entry-rule.stopAtr*atr>0&&cash>=notional){p={qty:notional/(entry*(1+fee)),entry,stop:entry-rule.stopAtr*atr,target:entry+rule.targetAtr*atr,bar:i,cost:notional};cash-=notional;}
  }
  if(p){if(c.open<=p.stop)close(c.open,i,'gap_stop');else if(c.low<=p.stop)close(p.stop,i,'stop_adverse_first');else if(c.high>=p.target)close(p.target,i,'target');}
  if(p&&i===end-1)close(c.close,i,'window_liquidation');
  const eq=cash+(p?p.qty*c.close*(1-slip)*(1-fee):0);peak=Math.max(peak,eq);dd=Math.max(dd,(peak-eq)/peak*100);equity.push(eq);
 }
 const pnls=trades.map(t=>t.pnl),net=cash-capital;
 const bhQty=notional/(rows[start].open*(1+slip)*(1+fee));
 const buyHoldNet=bhQty*rows[end-1].close*(1-slip)*(1-fee)-notional;
 return {rule:rule.id,netUsd:net,returnPct:net/capital*100,maxDrawdownPct:dd,closed:trades.length,winRate:trades.length?pnls.filter(p=>p>0).length/trades.length:null,buyHoldNetUsd:buyHoldNet,cashNetUsd:0,trades,equity};
}
const score=(r:ReturnType<typeof replayResearch>)=>r.closed<3?-1e9:r.netUsd-r.maxDrawdownPct*100;
export function walkForwardResearch(rows:Candle[],step:number,at=Date.now()/1000){
 validateBars(rows,step,at);if(rows.length<600)throw Error('Need at least 600 closed bars');
 const developmentEnd=Math.floor(rows.length*.8),embargo=10,testBars=Math.floor((developmentEnd-240-embargo)/3);
 const ledger:unknown[]=[];const folds=[];
 for(let k=0;k<3;k++){
  const trainEnd=240+k*testBars,testStart=trainEnd+embargo,testEnd=Math.min(testStart+testBars,developmentEnd);
  const ranked=SWING_CANDIDATES.map(rule=>({rule,metrics:replayResearch(rows,rule,80,trainEnd)})).sort((a,b)=>score(b.metrics)-score(a.metrics));
  ledger.push(...ranked.map(r=>({phase:'fold_train',fold:k,rule:r.rule.id,score:score(r.metrics),start:80,end:trainEnd})));
  const chosen=ranked[0].rule;folds.push({trainEnd,testStart,testEnd,chosen:chosen.id,validation:replayResearch(rows,chosen,testStart,testEnd)});
 }
 const ranked=SWING_CANDIDATES.map(rule=>({rule,metrics:replayResearch(rows,rule,80,developmentEnd)})).sort((a,b)=>score(b.metrics)-score(a.metrics));
 ledger.push(...ranked.map(r=>({phase:'final_train',rule:r.rule.id,score:score(r.metrics),end:developmentEnd})));
 const chosen=ranked[0].rule,finalStart=developmentEnd+embargo;
 const costs=[1,2,3].map(multiplier=>({multiplier,metrics:replayResearch(rows,chosen,finalStart,rows.length,.1*multiplier,.05*multiplier)}));
 return {schema:'research.walkforward.v1',mode:'RESEARCH_ONLY',promotionAllowed:false,stepSeconds:step,folds,ledger,
  final:{selected:chosen.id,start:finalStart,end:rows.length,costs},embargoBars:embargo,capitalUsd:10000,notionalUsd:1000,
  marketRisk:returnRisk(rows.slice(1).map((c,i)=>Math.log(c.close/rows[i].close)),365.25*86400/step),
  limitations:['Hypothetical OHLC fills; no queue, funding or market impact.','Five fixed candidates; final test is diagnostic only. Reusing it for selection invalidates it.','Research capital/notional differs from demo entries. No wallet mutation.']};
}
