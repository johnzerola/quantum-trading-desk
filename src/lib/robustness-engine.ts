/** Historical diagnostics, bounded/reproducible. No signals, wallet mutations or promotion. */
import type {Operation} from './agents';
import {netPnlOf} from './trading';
export function blockBootstrap(pnls:number[],paths=10000,block=5,seed=1729){
 if(!pnls.length)return {available:false as const,paths:0};
 if(pnls.length>20000||pnls.some(x=>!Number.isFinite(x))||!Number.isInteger(paths)||paths<100||paths>100000
  ||!Number.isInteger(block)||block<1||block>pnls.length)throw Error('Invalid bootstrap parameters');
 // Bound work independently of the number of recorded trades.
 const draws=Math.min(pnls.length,500),means:number[]=[];
 let value=seed>>>0;const random=()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296};
 for(let p=0;p<paths;p++){
  let sum=0,n=0;
  while(n<draws){const start=Math.floor(random()*pnls.length);for(let j=0;j<block&&n<draws;j++,n++)sum+=pnls[(start+j)%pnls.length]}
  means.push(sum/draws);
 }
 means.sort((a,b)=>a-b);const q=(p:number)=>means[Math.floor((means.length-1)*p)];
 return {available:true as const,paths,seed,blockSize:block,drawsPerPath:draws,
  meanPnlResamplingInterval95:[q(.025),q(.975)],positiveMeanResampleFraction:means.filter(x=>x>0).length/paths,
  interpretation:'Reamostragem circular de blocos históricos, não probabilidade de lucro futuro. Trades podem depender entre agentes; regime e seleção não modelados.'};
}
export function robustnessReport(operations:Operation[],now=Date.now()){
 const closed=operations.filter(o=>o.simulated&&o.status==='closed'&&o.exit!==undefined)
  .sort((a,b)=>(a.closedAt??0)-(b.closedAt??0));
 if(closed.length>20000)throw Error('History capacity exceeded');
 const metrics=(ops:Operation[])=>{
  const pnl=ops.map(o=>netPnlOf(o)).filter((p):p is number=>p!==null&&Number.isFinite(p));
  const wins=pnl.filter(p=>p>0),losses=pnl.filter(p=>p<0),sum=(a:number[])=>a.reduce((s,x)=>s+x,0);
  const net=sum(pnl),gain=sum(wins),loss=-sum(losses),avgWin=wins.length?gain/wins.length:null,avgLoss=losses.length?loss/losses.length:null;
  const fees=ops.reduce((s,o)=>s+(o.feeIn??0)+(o.feeOut??0),0);
  const bootstrap=blockBootstrap(pnl,10000,Math.min(5,Math.max(1,pnl.length)));
  return {closed:pnl.length,netUsd:net,feesUsd:fees,winRate:pnl.length?wins.length/pnl.length:null,
   profitFactor:loss?gain/loss:null,expectancyUsdPerTrade:pnl.length?net/pnl.length:null,
   avgWinUsd:avgWin,avgLossUsd:avgLoss,breakEvenWinRate:avgWin!==null&&avgLoss!==null?avgLoss/(avgWin+avgLoss):null,
   last20NetUsd:sum(pnl.slice(-20)),bootstrap,
   status:pnl.length<30?'INSUFFICIENT_SAMPLE':net<=0?'NEGATIVE_EXPECTANCY':'REQUIRES_NEW_PERIOD_VALIDATION'};
 };
 const agents=[...new Set(closed.map(o=>o.agentId))].map(id=>({agentId:id,...metrics(closed.filter(o=>o.agentId===id))}));
 return {mode:'DIAGNOSTIC_ONLY',at:now,promotionAllowed:false,ordersAllowed:false,overall:metrics(closed),agents,
  dailyGoal:{aspirational:true,minPct:.5,maxPct:1,referenceCapitalUsd:10000,minUsd:50,maxUsd:100,
   forcedTrades:false,increaseRiskToMeetTarget:false,stopAtTarget:false,
   referenceMaxOpenNotionalUsd:100,netReturnOnExposureNeededWithoutTurnoverPct:[50,100],
   note:'Meta sobre patrimônio total; US$20 por entrada e cinco posições não implicam capacidade de gerar US$50–100/dia. Ganhos não dispensam os limites de risco.'},
  limitations:['Mesma história usada para diagnosticar; não é validação fora da amostra.',
   'Reamostrar 10 mil vezes reduz ruído de simulação, não cria vantagem de mercado.',
   'Taxa de acerto depende do ganho/perda médio e dos custos. Nenhum agente é aprovado automaticamente.']};
}
