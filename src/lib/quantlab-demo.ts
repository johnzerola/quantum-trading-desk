import {demoEntryNotional} from './demo-entry-size';
import {DEFAULT_STRATEGY} from './strategies';
import {swingRisk,diverseCandidates} from './swing-risk';
export const QUANTLAB_CANDIDATES=['bollinger_meanrev','vwap_reversion','donchian_trend','ema_pullback','momentum_volume','orb_day'].flatMap(name=>['BTCUSDT','ETHUSDT'].map(symbol=>`quantlab-${symbol}-${name}`));
export type QuantlabDemo={enabled:boolean;selected:string[];startedAt:number|null};
export const newQuantlabDemo=():QuantlabDemo=>({enabled:false,selected:QUANTLAB_CANDIDATES.slice(0,2),startedAt:null});
export function quantlabExit(raw:any,id:string,side:'LONG'|'SHORT',openedAt:number,now=Date.now(),version?:unknown){
 if(!raw||raw.mode!=='PAPER_CANDIDATE_SIGNALS'||raw.liveOrders!==false||!Number.isFinite(raw.at)||now<raw.at||now-raw.at>180000||!Array.isArray(raw.signals))return null;
 const s=raw.signals.find((x:any)=>x.id===id);if(!s||!QUANTLAB_CANDIDATES.includes(id)||![0,1,-1].includes(s.side)||!Number.isFinite(s.barCloseAt)||s.barCloseAt>now||s.barCloseAt<=openedAt)return null;
 const signalSide=version?(s.challengerVersion===version?s.side:null):(s.originalSide??s.side);
 if(signalSide===null)return null; // Changed model cannot rewrite an existing position's exit rule.
 return signalSide!==(side==='LONG'?1:-1)?'quantlab_closed_bar_exit':null;
}
export function selectQuantlab(state:QuantlabDemo,retired:Record<string,unknown>){
 const selected=state.selected.filter(id=>QUANTLAB_CANDIDATES.includes(id)&&!retired[id]).slice(0,2);
 for(const id of QUANTLAB_CANDIDATES)if(selected.length<2&&!retired[id]&&!selected.includes(id))selected.push(id);
 return {...state,selected};
}
export function scheduleQuantlab(state:QuantlabDemo,retired:Record<string,unknown>,eligible:string[],open:string[],metadata:Record<string,{symbol:string;family:string;regime:string}>={}){
 const preferred=diverseCandidates([...state.selected.filter(id=>eligible.includes(id)),...eligible].filter((id,i,a)=>a.indexOf(id)===i),metadata,open);
 const pool=[...preferred,...state.selected,...QUANTLAB_CANDIDATES];
 const selected:string[]=[];for(const id of pool)if(selected.length<2&&QUANTLAB_CANDIDATES.includes(id)&&!retired[id]&&!selected.includes(id))selected.push(id);
 return {...state,selected};
}
export function quantlabDecision(raw:any,id:string,market:number,lastActivity:number,now=Date.now()){
 const fail=(reason:string)=>({entry:false,reason});
 if(!raw||raw.mode!=='PAPER_CANDIDATE_SIGNALS'||raw.liveOrders!==false||!Number.isFinite(raw.at)||now<raw.at||now-raw.at>180000||!Array.isArray(raw.signals))return fail('Sinais QuantLab ausentes ou antigos.');
 const s=raw.signals.find((x:any)=>x.id===id);if(!s||!QUANTLAB_CANDIDATES.includes(id)||id!==`quantlab-${s.symbol}-${s.strategy}`||!['15m','4h'].includes(s.timeframe))return fail('Candidato inválido.');
 const duration=s.timeframe==='15m'?900000:14400000;
 if(!Number.isFinite(s.barCloseAt)||s.barCloseAt>now||now-s.barCloseAt>duration+120000||lastActivity>=s.barCloseAt)return fail('Vela antiga, aberta ou já consumida por este agente.');
 const adapted=s.timeframe==='4h'&&s.riskValidation?.status==='PASSED_CAUSAL_COST_STRESS'&&Number.isFinite(s.riskValidation.at)&&s.riskValidation.at<=now&&now-s.riskValidation.at<86400000?swingRisk(s.stopPct,s.targetPct):null;
 if(![s.reference,s.stopPct,s.targetPct,market].every(Number.isFinite)||s.reference<=0||market<=0||(!adapted&&(s.stopPct<.15||s.stopPct>5||s.targetPct<.9||s.targetPct>15)))return fail('Alvo/stop fora do demo; adaptação swing exige validação causal e custos.');
 if(Math.abs(market/s.reference-1)>.03)return fail('Preço afastado mais de 3% do sinal fechado.');
 if(s.side!==1&&s.side!==-1)return fail('Sem entrada na regra original QuantLab.');
 if(s.challengerVersion)return fail('Modelo anterior exige revalidação no horizonte swing de 24h.');
 const version=typeof s.challengerVersion==='string'&&/^[a-f0-9]{64}$/.test(s.challengerVersion)?s.challengerVersion:null;
 const challengerRisk=version?swingRisk(s.stopPct,s.targetPct):null;
 if(version&&!challengerRisk)return fail('Risco da candidata qualificada incompatível com orçamento.');
 const proposedNotional=demoEntryNotional(challengerRisk?.notional??adapted?.notional??20);
 if(!proposedNotional)return fail('Valor demo inválido; entrada recusada.');
 return {entry:true,reason:version?'Candidata QuantLab qualificada em janela nova; ainda sujeita a risco.':'Sinal original QuantLab com proteção nativa; experimento fictício, sem vantagem comprovada.',symbol:s.symbol,evidence:{signalAt:raw.at,barCloseAt:s.barCloseAt,timeframe:s.timeframe,reference:s.reference,features:{...s.features,...(version?{challengerVersion:version}:{})},protectiveTargetOverlay:s.protectiveTargetOverlay===true},regime:s.regime==='range'?'range' as const:'trend' as const,
  strategy:{...DEFAULT_STRATEGY,id:version?id+'@'+version.slice(0,12):id,name:`QuantLab ${s.strategy} · ${s.symbol}${version?' · validada':''}`,side:s.side===1?'LONG' as const:'SHORT' as const,notional:proposedNotional,
   stopLossPct:s.stopPct,takeProfitPct:s.targetPct,maxMinutes:1440}};
}
