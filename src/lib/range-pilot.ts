/** Fixed-rule, cost-aware mean reversion. Experimental demo, not a profitability claim. */
import type {Candle} from './market';
export function fiveMinuteBars(rows:Candle[],now=Date.now()){
 const groups=new Map<number,Candle[]>();
 for(const c of rows){if((c.time+60)*1000>now)continue;const time=Math.floor(c.time/300)*300;const list=groups.get(time)??[];list.push(c);groups.set(time,list)}
 const bars:Candle[]=[];
 for(const [time,list] of groups){list.sort((a,b)=>a.time-b.time);
  if(list.length!==5||list.some((c,i)=>c.time!==time+i*60)||(time+300)*1000>now)continue;
  bars.push({time,open:list[0].open,high:Math.max(...list.map(c=>c.high)),low:Math.min(...list.map(c=>c.low)),close:list[4].close,volume:list.reduce((s,c)=>s+c.volume,0)});
 }
 return bars.sort((a,b)=>a.time-b.time);
}
export function rangeDecision(rows:Candle[],side:'LONG'|'SHORT',feePct:number,slippagePct:number,now=Date.now()){
 const no=(reason:string)=>({entry:false,reason,targetPct:0,stopPct:1,maxMinutes:180});
 if(![feePct,slippagePct].every(Number.isFinite)||feePct<0||slippagePct<0)return no('Custos inválidos.');
 const bars=rows.filter(c=>(c.time+300)*1000<=now).slice(-61),last=bars.at(-1),previous=bars.at(-2);
 if(bars.length<61||!last||!previous||now-(last.time+300)*1000>600000)return no('Reversão aguarda 61 velas 5m fechadas e recentes.');
 if(bars.some((c,i)=>![c.open,c.high,c.low,c.close,c.volume].every(Number.isFinite)||c.close<=0||c.volume<0||(i>0&&c.time-bars[i-1].time!==300)))return no('Velas 5m inválidas ou com lacunas.');
 const history=bars.slice(0,-1),mean=history.reduce((s,c)=>s+c.close,0)/60;
 const std=Math.sqrt(history.reduce((s,c)=>s+(c.close-mean)**2,0)/60);
 if(!(std>0))return no('Faixa sem dispersão suficiente.');
 const lower=mean-1.5*std,upper=mean+1.5*std;
 const volume=history.slice(-20).reduce((s,c)=>s+c.volume,0)/20;
 if(!(volume>0)||last.volume<volume*.5)return no('Reversão: volume 5m abaixo de 50% da média.');
 // Mean/bands are frozen from prior bars; require price to start returning after an excursion.
 const confirmation=side==='LONG'?previous.close<lower&&last.close>previous.close&&last.close<mean:
  previous.close>upper&&last.close<previous.close&&last.close>mean;
 if(!confirmation)return no('Reversão: sem excesso de preço seguido de retorno confirmado na vela 5m.');
 const targetPct=(side==='LONG'?mean/last.close-1:1-mean/last.close)*100;
 const minTarget=Math.max(.9,3*(2*feePct+2*slippagePct));
 if(targetPct<minTarget||targetPct>5)return no(`Reversão: espaço até a média ${targetPct.toFixed(2)}%; mínimo ${minTarget.toFixed(2)}% para custos.`);
 const stopPct=Math.max(.5,Math.min(2,targetPct/1.5));
 return {entry:true,reason:'Reversão 5m confirmada; ainda exige regime lateral e risco.',targetPct,stopPct,maxMinutes:180,mean,lower,upper};
}
