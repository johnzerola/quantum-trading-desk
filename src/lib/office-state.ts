import { type Agent, type Operation } from './agents';
import { netPnlOf } from './trading';
import type { Point } from './office-navigation';
import { OFFICE_STATIONS, OFFICE_MEETING_CHAIRS } from './office-layout';
import { realizedByAgent } from './operation-history';
export const TRADING_SEATS = [{x:10,y:17.6},{x:25,y:17.6}];
export function tradingSeat(index:number) { return TRADING_SEATS[index]; }
export interface OfficeSeat { id:string; room:'research'|'trading'|'risk'|'meeting'|'lounge'|'development'|'quant'|'quality'; approachPoint:Point; seatPoint:Point; exitPoint:Point; facing:number }
const station=(id:string,x:number,z:number,room:OfficeSeat['room'],facing=Math.PI):OfficeSeat=>{const approach={x:(x-Math.sin(facing)*1.1)*5+50,y:(z-Math.cos(facing)*1.1)*6+50};return {id,room,seatPoint:{x:x*5+50,y:z*6+50},approachPoint:approach,exitPoint:approach,facing};};
export const OFFICE_SEATS:OfficeSeat[]=[...OFFICE_STATIONS.map(s=>station(s.id,s.x,s.z+1.1,s.room)),...OFFICE_MEETING_CHAIRS.map(([x,z],i)=>station(`meeting-${i+1}`,x,z,'meeting',i===0?Math.PI/2:i===1?-Math.PI/2:Math.PI)),station('lounge-1',3,6.8,'lounge',Math.PI/2),station('lounge-2',5,6.8,'lounge',-Math.PI/2)];
export function reserveSeat(agentId:string,room:OfficeSeat['room'],occupied:Map<string,string>,leavingSeat?:string){const own=OFFICE_SEATS.find(s=>s.room===room&&occupied.get(s.id)===agentId);if(own)return own;for(const [id,owner] of occupied)if(owner===agentId&&id!==leavingSeat)occupied.delete(id);const free=OFFICE_SEATS.find(s=>s.room===room&&!occupied.has(s.id));if(free)occupied.set(free.id,agentId);return free;}
export function agentTradeSummary(agent: Agent, operations: Operation[], prices: Record<string,number>) {
  const own = operations.filter(o=>o.agentId===agent.id);
  const active = own.find(o=>o.status==='open');
  const op = active ?? own.slice().sort((a,b)=>(b.closedAt??b.openedAt??0)-(a.closedAt??a.openedAt??0))[0];
  const mark = op ? prices[op.symbol] : undefined;
  const pnl = op && (op.exit!==undefined || mark!==undefined) ? netPnlOf(op,mark) : null;
  return { hasPosition: Boolean(active), operating: agent.status==='trading' || Boolean(active), symbol: op?.symbol ?? null, pnl, simulated: op?.simulated ?? false, closed: op?.status==='closed', operationId:op?.id, at:op?.closedAt??op?.openedAt, accumulated:realizedByAgent(operations,agent.id) };
}
export function officeResult(summary:ReturnType<typeof agentTradeSummary>,hideValues=false){
 const pnl=summary.pnl;
 if(!summary.operationId)return {kind:'neutral',text:'○ Sem posição'};
 if(pnl===null||!Number.isFinite(pnl))return {kind:'none',text:'◷ Resultado indisponível · aguardando preço'};
 const rounded=Math.round(pnl*100)/100;
 const kind=rounded>0?'profit':rounded<0?'loss':'neutral';
 const value=hideValues?'••••':`${rounded>0?'+':''}${(rounded===0?0:rounded).toFixed(2)} USDT`;
 return {kind,text:`${kind==='profit'?'▲ Lucro':kind==='loss'?'▼ Prejuízo':'● No zero'} ${value} líquido`};
}
/** Activity and exposure are separate: a trading task does not prove an open position. */
export function officePosition(summary:ReturnType<typeof agentTradeSummary>){
 return summary.hasPosition?'● Posição aberta':'○ Sem posição';
}
export function officeAccumulated(summary:ReturnType<typeof agentTradeSummary>, hideValues=false){
  const total=summary.accumulated;
  const result=officeResult({...summary,operationId:'accumulated',pnl:total.net},hideValues);
  return {...result,text:`Acumulado · ${result.text}${total.unavailable?' · parcial':''} · ${total.source}`};
}
