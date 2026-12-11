import {pilotSignal} from './continuous-demo';
import {technicalEntryGate} from './technical-gate';
import type {Candle} from './market';
import type {TradingStrategy} from './strategies';
/** Broader observation universe, identical entry vetoes and no extra operator slot. */
export function pilotOpportunities(datasets:Record<string,Candle[]>,marks:Record<string,number>,context:unknown,strategy:TradingStrategy,lastActivity:number,now:number,feePct:number,slippagePct:number,exposure:Record<string,number>={}){
 const symbols=strategy.id.startsWith('learned-')?['BTCUSDT']:['BTCUSDT','ETHUSDT'];
 const checks=symbols.map(symbol=>{
  const market=marks[symbol];const d=pilotSignal(datasets[symbol]??[],strategy,lastActivity,now,feePct,slippagePct);
  if(!Number.isFinite(market)||market<=0)return {symbol,entry:false,reason:'Preço fresco indisponível.'};
  if(!d.entry)return {symbol,entry:false,reason:d.reason};
  const gate=technicalEntryGate(context,symbol,strategy.side,strategy.takeProfitPct,feePct,slippagePct,now);
  return {symbol,entry:gate.ok,reason:gate.ok?d.reason:gate.reasons.join(' ')};
 });
 const approved=checks.filter(c=>c.entry).sort((a,b)=>(exposure[a.symbol]??0)-(exposure[b.symbol]??0));
 return {selected:approved[0]??null,checks};
}
