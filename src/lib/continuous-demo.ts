import {DEMO_ENTRY_USD} from './demo-entry-size';
/** Explicitly authorized forward experiment; not promotion of a validated strategy. */
import type {Candle} from './market';
import {DEFAULT_STRATEGY,type TradingStrategy} from './strategies';
import {fiveMinuteBars,rangeDecision} from './range-pilot';
export type PilotRole='trend-long'|'trend-short'|'breakout'|'range-long'|'range-short';
export type ForwardState={enabled:boolean;slots:{role:PilotRole;generation:number;agentId:string}[]};
export const pilotId=(role:PilotRole,generation:number)=>`pilot-v2-${role}-g${generation}`;
export const newForward=():ForwardState=>({enabled:false,slots:(['trend-long','trend-short','breakout'] as PilotRole[]).map(role=>({role,generation:1,agentId:pilotId(role,1)}))});
export function withRangePilots(forward:ForwardState):ForwardState{
 return {...forward,slots:[...forward.slots,...(['range-long','range-short'] as PilotRole[]).filter(role=>!forward.slots.some(s=>s.role===role)).map(role=>({role,generation:1,agentId:pilotId(role,1)}))]};
}
export function resumePaper(savedEnabled:boolean,forwardEnabled:boolean,policy:boolean,readOnly:boolean){return savedEnabled&&forwardEnabled&&policy&&!readOnly}
export function pilotBudgetAllows(dayPnl:number){return Number.isFinite(dayPnl)&&dayPnl> -3}
export function rotatePilots(forward:ForwardState,retired:Record<string,{at:number}>,now:number){
 if(!forward.enabled)return forward;
 return {...forward,slots:forward.slots.map(slot=>retired[slot.agentId]&&now-retired[slot.agentId].at>=1800_000?
  {...slot,generation:slot.generation+1,agentId:pilotId(slot.role,slot.generation+1)}:{...slot})};
}
export function pilotStrategies(forward:ForwardState):TradingStrategy[]{
 return forward.slots.map(s=>({...DEFAULT_STRATEGY,id:s.agentId,name:`Demo experimental ${s.role} v${s.generation}`,
  side:s.role.endsWith('short')?'SHORT':'LONG',kind:s.role==='breakout'?'breakout':'sma',
  fast:[12,20,30][(s.generation-1)%3],slow:[48,60,90][(s.generation-1)%3],breakoutEntry:20,breakoutExit:10,
  notional:DEMO_ENTRY_USD,stopLossPct:1,takeProfitPct:2,maxMinutes:120}));
}
/** Uses closed 1m candles and a steady trend rather than forcing a new crossover each restart. */
export function pilotSignal(rows:Candle[],strategy:TradingStrategy,lastActivity:number,now=Date.now(),feePct=.1,slippagePct=.05){
 if(strategy.id.includes('-range-')){
  if(now-lastActivity<300000)return {entry:false,reason:'Reversão: intervalo de 5 min após a operação.'};
  return rangeDecision(fiveMinuteBars(rows,now),strategy.side,feePct,slippagePct,now);
 }
 const bars=rows.filter(c=>(c.time+60)*1000<=now);const last=bars.at(-1);
 if(!last||bars.length<strategy.slow+2||now-(last.time+60)*1000>120000)return {entry:false,reason:'Velas 1m ausentes ou antigas.'};
 if(now-lastActivity<60000)return {entry:false,reason:'Intervalo mínimo de 60s após operação.'};
 const avg=(n:number)=>bars.slice(-n).reduce((s,c)=>s+c.close,0)/n;
 const fast=avg(strategy.fast),slow=avg(strategy.slow),volume=bars.slice(-20).reduce((s,c)=>s+c.volume,0)/20;
 if(!Number.isFinite(fast)||!Number.isFinite(slow)||slow<=0||volume<=0||last.volume<volume*.5)return {entry:false,reason:`Volume 1m insuficiente (${volume>0?(last.volume/volume).toFixed(2):'indefinido'}× da média; mínimo 0,50×).`};
 if(Math.abs(fast/slow-1)<.0002)return {entry:false,reason:'Médias sem separação suficiente.'};
 const short=strategy.side==='SHORT';let entry=short?fast<slow&&last.close<fast:fast>slow&&last.close>fast;
 if(strategy.kind==='breakout')entry=entry&&last.close>Math.max(...bars.slice(-21,-1).map(c=>c.high));
 return {entry,reason:entry?'Sinal experimental presente; ainda exige risco e contexto 4h.':'Sem confirmação de tendência/rompimento 1m.'};
}
