/** Fixed conservative limits for the paper runner; no model may override these checks. */
export const PORTFOLIO_POLICY={maxPositions:5,maxGrossPct:20,maxAssetPct:5,maxDailyLossPct:2,maxDrawdownPct:10,targetAnnualVol:.2};
export function portfolioGate(input:{equity:number;cash:number;dayStart:number;peak:number;gross:number;assetExposure:number;positions:number;notional:number}){
 if(!Object.values(input).every(Number.isFinite)||input.equity<=0||input.notional<=0)return {ok:false,reason:'Invalid portfolio values'};
 if(input.equity<=input.peak*.9)return {ok:false,reason:'Portfolio drawdown'};
 if(input.equity<=input.dayStart*.98)return {ok:false,reason:'Daily loss'};
 if(input.positions>=5)return {ok:false,reason:'Five concurrent positions'};
 if(input.notional>input.cash)return {ok:false,reason:'Insufficient shared cash'};
 if(input.gross+input.notional>input.equity*.2)return {ok:false,reason:'Gross exposure'};
 if(input.assetExposure+input.notional>input.equity*.05)return {ok:false,reason:'Asset concentration'};
 return {ok:true,reason:'Paper risk approved'};
}
export function returnRisk(returns:number[],barsPerYear:number){
 if(returns.length<30||!returns.every(Number.isFinite)||!Number.isFinite(barsPerYear)||barsPerYear<=0)throw Error('Insufficient valid risk sample');
 const mean=returns.reduce((a,b)=>a+b,0)/returns.length,variance=returns.reduce((s,r)=>s+(r-mean)**2,0)/(returns.length-1);
 const losses=returns.map(r=>-r).sort((a,b)=>b-a),tail=losses.slice(0,Math.max(1,Math.ceil(losses.length*.05)));
 return {annualVol:Math.sqrt(variance*barsPerYear),var95:Math.max(0,losses[Math.max(0,Math.ceil(losses.length*.05)-1)]),expectedShortfall95:Math.max(0,tail.reduce((a,b)=>a+b,0)/tail.length)};
}
export function alignedCorrelation(a:{time:number;value:number}[],b:{time:number;value:number}[]){
 const byTime=new Map(b.map(x=>[x.time,x.value]));const pairs=a.filter(x=>byTime.has(x.time)).map(x=>[x.value,byTime.get(x.time)!]);
 if(pairs.length<30||!pairs.flat().every(Number.isFinite))return null;
 const ma=pairs.reduce((s,p)=>s+p[0],0)/pairs.length,mb=pairs.reduce((s,p)=>s+p[1],0)/pairs.length;
 let cov=0,va=0,vb=0;for(const [x,y] of pairs){cov+=(x-ma)*(y-mb);va+=(x-ma)**2;vb+=(y-mb)**2;}
 return va&&vb?cov/Math.sqrt(va*vb):null;
}
