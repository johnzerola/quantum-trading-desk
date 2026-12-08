/** Sampling audit, never claims absence of outages between observations. */
export function runtimeCoverage(records:{at:number;state?:string;available?:boolean}[],now=Date.now()){
 const start=now-86400_000;
 const rows=records.filter(x=>Number.isFinite(x?.at)&&x.at>=start&&x.at<=now).sort((a,b)=>a.at-b.at);
 const unique=rows.filter((x,i)=>!i||x.at!==rows[i-1].at);
 const first=unique.at(0)?.at??null,last=unique.at(-1)?.at??null;
 let largestGap=0;for(let i=1;i<unique.length;i++)largestGap=Math.max(largestGap,unique[i].at-unique[i-1].at);
 return {windowHours:24,observations:unique.length,firstAt:first,lastAt:last,
  observedSpanHours:first!==null&&last!==null?(last-first)/3600_000:0,
  healthyObservations:unique.filter(x=>x.state==='healthy'&&x.available===true).length,
  unhealthyObservations:unique.filter(x=>x.state!=='healthy'||x.available!==true).length,
  largestInternalGapSeconds:largestGap/1000,
  covers24hWindow:first!==null&&last!==null&&first-start<=120000&&now-last<=120000&&largestGap<=150000,
  healthy24hEvidence:first!==null&&last!==null&&first-start<=120000&&now-last<=120000&&largestGap<=150000&&unique.every(x=>x.state==='healthy'&&x.available===true),
  note:'Registros aproximadamente a cada minuto; amostragem não comprova ausência de interrupções entre registros. Sem histórico anterior, não afirmar 24h.'};
}
