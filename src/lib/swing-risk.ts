/** Preserve strategy stop distance; reduce fictitious position size instead of clipping it. */
export function swingRisk(stopPct:number,targetPct:number,feePct=.1,slippagePct=.05){
 if(![stopPct,targetPct,feePct,slippagePct].every(Number.isFinite)||stopPct<.15||stopPct>10||targetPct<.9||targetPct>20||feePct<0||slippagePct<0)return null;
 const lossBudgetUsd=.2;
 const notional=Math.min(20,lossBudgetUsd/((stopPct+2*feePct+2*slippagePct)/100));
 if(notional<1)return null;
 return {notional,stopLossPct:stopPct,takeProfitPct:targetPct,lossBudgetUsd,estimatedStopLossUsd:notional*(stopPct+2*feePct+2*slippagePct)/100,
  caveat:'Gap and slippage can exceed the estimated stop budget.'};
}
export function diverseCandidates(ids:string[],metadata:Record<string,{symbol:string;family:string;regime:string}>,fixed:string[]){
 const out=[...fixed];
 const pool=ids.filter(id=>!out.includes(id));
 while(pool.length){
  pool.sort((a,b)=>{
   const score=(id:string)=>{const m=metadata[id];if(!m)return 0;return out.reduce((s,x)=>{const p=metadata[x];return s+(p?.symbol===m.symbol?1:0)+(p?.family===m.family?3:0)+(p?.regime===m.regime?1:0)},0)};
   return score(a)-score(b)||ids.indexOf(a)-ids.indexOf(b);
  });out.push(pool.shift()!);
 }
 return out;
}
