import {rangeDecision} from '../src/lib/range-pilot';
import {technicalEntryGate} from '../src/lib/technical-gate';
import {openPaper,closePaper,netPnlOf} from '../src/lib/trading';
import type {Operation} from '../src/lib/agents';
const raw=await Bun.file(new URL('../research-input/range-validation.json',import.meta.url)).json();
const bars=raw.rows.map((x:any[])=>({time:Number(x[0])/1000,open:Number(x[1]),high:Number(x[2]),low:Number(x[3]),close:Number(x[4]),volume:Number(x[5])}));
if(bars.some((c:any,i:number)=>i>0&&c.time-bars[i-1].time!==300))throw Error('Gap in research data');
const split=Math.floor(bars.length*.7),embargo=36;
function replay(start:number,end:number,side:'LONG'|'SHORT',cost:number){
 let p:Operation|null=null,lastExit=-1,contextIndex=0;const trades:number[]=[];let peak=0,eq=0,drawdown=0;
 const costs={feePct:.1*cost,slippagePct:.05*cost};
 for(let i=start;i<end;i++){
  const c=bars[i],now=c.time*1000;
  while(contextIndex+1<raw.context.length&&raw.context[contextIndex+1].at+14400000<=now)contextIndex++;
  const context=raw.context[contextIndex];
  if(p){
   const stop=p.entry*(1+(side==='LONG'?-1:1)*(p.stopLossPct??1)/100),target=p.entry*(1+(side==='LONG'?1:-1)*(p.takeProfitPct??1)/100);
   let px:number|null=null;
   if(side==='LONG'){if(c.open<=stop)px=c.open;else if(c.low<=stop)px=stop;else if(c.high>=target)px=Math.max(c.open,target)}
   else{if(c.open>=stop)px=c.open;else if(c.high>=stop)px=stop;else if(c.low<=target)px=Math.min(c.open,target)}
   if(px===null&&now-(p.openedAt??now)>=180*60000)px=c.open;
   if(px===null&&i===end-1)px=c.close;
   if(px!==null){Object.assign(p,closePaper(p,px),{status:'closed',closedAt:now});const net=netPnlOf(p)!;trades.push(net);eq+=net;peak=Math.max(peak,eq);drawdown=Math.max(drawdown,peak-eq);p=null;lastExit=i}
  }
  if(p||lastExit===i||i===end-1)continue;
  const decision=rangeDecision(bars.slice(Math.max(0,i-61),i),side,costs.feePct,costs.slippagePct,now);
  if(!decision.entry)continue;
  const gate=technicalEntryGate({mode:'RESEARCH_ONLY',at:now,reports:[{symbol:'BTCUSDT',technical:context}]},'BTCUSDT',side,decision.targetPct,costs.feePct,costs.slippagePct,now,'range');
  if(!gate.ok)continue;
  p={id:String(i),agentId:'research-range',symbol:'BTCUSDT',side,status:'open',simulated:true,openedAt:now,...openPaper(c.open,side,20,costs),stopLossPct:decision.stopPct,takeProfitPct:decision.targetPct};
  // Entry candle can hit brackets too. Resolve ambiguous OHLC stop first.
  const stop=p.entry*(1+(side==='LONG'?-1:1)*decision.stopPct/100),target=p.entry*(1+(side==='LONG'?1:-1)*decision.targetPct/100);
  let immediate:number|null=null;
  if(side==='LONG'){if(c.low<=stop)immediate=stop;else if(c.high>=target)immediate=target}
  else{if(c.high>=stop)immediate=stop;else if(c.low<=target)immediate=target}
  if(immediate!==null){Object.assign(p,closePaper(p,immediate),{status:'closed',closedAt:now});const net=netPnlOf(p)!;trades.push(net);eq+=net;peak=Math.max(peak,eq);drawdown=Math.max(drawdown,peak-eq);p=null;lastExit=i}
 }
 return {closed:trades.length,netUsd:trades.reduce((a,b)=>a+b,0),wins:trades.filter(x=>x>0).length,maxRealizedDrawdownUsd:drawdown};
}
const report={at:Date.now(),mode:'FIXED_RULE_DIAGNOSTIC',promotionAllowed:false,rows:bars.length,split,embargoBars:embargo,
 dataSha256:new Bun.CryptoHasher('sha256').update(JSON.stringify(raw)).digest('hex'),
 results:(['LONG','SHORT'] as const).map(side=>({side,development:replay(61,split,side,1),final:[1,2,3].map(cost=>({costMultiplier:cost,...replay(split+embargo,bars.length,side,cost)}))})),
 limitations:['Fixed rules, no parameter search. Final period is diagnostic, not strategy approval.','OHLC hypothetical fills; costs and adverse-first stops; regime4h uses only candles closed at decision.','Small sample cannot establish profitability. No wallet changes.']};
await Bun.write(new URL('../research-output/range-validation.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
