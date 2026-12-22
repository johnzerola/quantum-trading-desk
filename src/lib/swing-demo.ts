import type {TradingStrategy} from './strategies';
const BASE:TradingStrategy={id:'swing',name:'Swing experimental',kind:'sma',side:'LONG',origin:'manual',fast:20,slow:50,rsiPeriod:14,rsiEntry:30,rsiExit:55,breakoutEntry:20,breakoutExit:10,notional:5,stopLossPct:1,takeProfitPct:2,maxMinutes:1440};
import {demoEntryNotional} from './demo-entry-size';
/** Every veto is additional to the unchanged execution risk/context checks. */
export function swingDecision(raw:any,role:string,marks:Record<string,number>,lastActivity:number,now:number){
 const fail=(reason:string)=>({entry:false as const,reason});
 if(raw?.mode!=='SWING_DEMO_SIGNALS'||raw.liveOrders!==false||!Number.isFinite(raw.at)||now<raw.at||now-raw.at>180000||!Array.isArray(raw.signals))return fail('Dados swing ausentes ou antigos; sem retorno ao sinal 1m.');
 const checks:string[]=[];
 for(const s of raw.signals.filter((s:any)=>s.role===role)){
  const duration=s.timeframe==='1h'?3600000:s.timeframe==='4h'?14400000:0;
  const market=marks[s.symbol];
  if(!['BTCUSDT','ETHUSDT'].includes(s.symbol)||!duration||s.policyVersion!=='swing-closed-v1'||s.liveOrders!==false||s.experimental!==true||![s.barCloseAt,s.reference,s.stopPct,s.targetPct,s.notionalUsd,s.maxMinutes].every(Number.isFinite)||s.reference<=0||!Number.isFinite(market)||market<=0||now<s.barCloseAt||now-s.barCloseAt>duration+120000||lastActivity>=s.barCloseAt||Math.abs(market/s.reference-1)>.03){checks.push('Vela, preço ou versão swing inválidos/consumidos.');continue}
  if(s.side!==(role==='trend-short'?-1:1)||s.maxMinutes!==1440||s.stopPct<.5||s.stopPct>5||s.targetPct<.9||s.targetPct>15||s.notionalUsd<=0||s.notionalUsd>5||s.notionalUsd*(s.stopPct+.3)/100>.2+1e-12){checks.push('Limites swing/custos recusados.');continue}
  if(s.entry!==true){checks.push(s.symbol+': '+String(s.reason));continue}
  return {entry:true as const,reason:'Swing experimental: vela fechada e confirmação 15m.',symbol:s.symbol,
   strategy:{...BASE,id:`swing-v1-${role}-${s.timeframe}`,name:`Swing ${role} ${s.timeframe}`,side:s.side===1?'LONG' as const:'SHORT' as const,notional:demoEntryNotional(s.notionalUsd),stopLossPct:s.stopPct,takeProfitPct:s.targetPct,maxMinutes:s.maxMinutes},
   evidence:{signalAt:raw.at,barCloseAt:s.barCloseAt,timeframe:s.timeframe,reference:s.reference,features:{policyVersion:s.policyVersion,experimental:true},protectiveTargetOverlay:false}};
 }
 return fail(checks.join(' | ')||'Sem sinal swing para este agente.');
}
