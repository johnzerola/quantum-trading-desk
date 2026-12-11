/** Fifteen strategy seats, not fifteen independent LLMs. Runtime owns eligibility. */
export type OperatorProfile={seat:string;name:string;family:string;symbol:string;timeframe:string;rhythm:string;method:string;binding:string;experimental:true};
export const OPERATOR_PROFILES:OperatorProfile[]=[
 {seat:'atlas',name:'Atlas',family:'Tendência compradora',symbol:'BTCUSDT',timeframe:'1m',rhythm:'Velas fechadas de 1 minuto; contexto 4h',method:'Médias móveis e confirmação de tendência',binding:'pilot:trend-long',experimental:true},
 {seat:'boreal',name:'Boreal',family:'Tendência vendedora',symbol:'BTCUSDT',timeframe:'1m',rhythm:'Velas fechadas de 1 minuto; contexto 4h',method:'Médias móveis e confirmação de tendência SHORT',binding:'pilot:trend-short',experimental:true},
 {seat:'orion',name:'Orion',family:'Rompimento',symbol:'BTCUSDT',timeframe:'1m',rhythm:'Rompimento confirmado em vela fechada; contexto 4h',method:'Máxima das 20 velas anteriores e tendência',binding:'pilot:breakout',experimental:true},
 ...[
  ['bollinger_meanrev','Lyra','Vega','Reversão Bollinger','4h','Desvio de preço e retorno à média'],
  ['vwap_reversion','Nilo','Delta','Reversão VWAP','15m','Preço relativo à média ponderada por volume'],
  ['donchian_trend','Taurus','Draco','Tendência Donchian','4h','Canal de máximas e mínimas históricas'],
  ['ema_pullback','Íris','Ceres','Pullback EMA','4h','Retração em tendência e médias exponenciais'],
  ['momentum_volume','Pulsar','Nova','Momentum e volume','15m','Direção do movimento confirmada por volume'],
  ['orb_day','Aurora','Helios','Rompimento inicial','15m','Faixa inicial e regra original QuantLab'],
 ].flatMap(([family,btc,eth,label,timeframe,method])=>['BTCUSDT','ETHUSDT'].map((symbol,i)=>({seat:`${family}-${symbol}`,name:i?eth:btc,family:label,symbol,timeframe,rhythm:`Avalia vela ${timeframe} fechada; contexto 4h e risco`,method,binding:`quantlab-${symbol}-${family}`,experimental:true as const}))),
];
export function operatorRoster(forward:{slots:{role:string;agentId:string}[]},active:string[],retired:Record<string,unknown>,checks:Record<string,{reason?:string}>,operations:{agentId:string;status:string}[]){
 return OPERATOR_PROFILES.map(profile=>{
  const p=profile.binding.startsWith('pilot:')?{...profile,symbol:'BTCUSDT / ETHUSDT (modelo aprendido: BTC)',rhythm:profile.rhythm+'; busca experimental nos dois pares'}:profile;
  const id=p.binding.startsWith('pilot:')?forward.slots.find(s=>s.role===p.binding.slice(6))?.agentId:p.binding;
  return {...p,agentId:id??null,status:id&&retired[id]?'RETIRED':id&&operations.some(o=>o.agentId===id&&o.status==='open')?'POSITION_OPEN':id&&active.includes(id)?'SELECTED_WAITING_SIGNAL':'RESERVE',reason:id&&retired[id]?'Retirado após perdas; não é reativado por um sinal novo.':id?checks[id]?.reason??null:null};
 });
}
export function operatorName(id:string){
 const binding=id.startsWith('pilot-v2-')?'pilot:'+id.replace(/^pilot-v2-/,'').replace(/-g\d+$/,''):id;
 return OPERATOR_PROFILES.find(p=>p.binding===binding)?.name;
}
