import { type Agent, type Operation } from './agents';
import { netPnlOf } from './trading';
import type { Point } from './office-navigation';
export const TRADING_SEATS = [{x:70,y:20.6},{x:90,y:20.6}];
export function tradingSeat(index:number) { return TRADING_SEATS[index]; }
export interface OfficeSeat { id:string; room:'research'|'trading'|'risk'|'meeting'|'lounge'; approachPoint:Point; seatPoint:Point; exitPoint:Point; facing:number }
const station=(id:string,x:number,z:number,room:OfficeSeat['room'],facing=Math.PI):OfficeSeat=>{const approach={x:(x-Math.sin(facing)*1.1)*5+50,y:(z-Math.cos(facing)*1.1)*6+50};return {id,room,seatPoint:{x:x*5+50,y:z*6+50},approachPoint:approach,exitPoint:approach,facing};};
export const OFFICE_SEATS:OfficeSeat[]=[station('research-1',-8,-4.9,'research'),station('research-2',-4,-4.9,'research'),station('trade-1',4,-4.9,'trading'),station('trade-2',8,-4.9,'trading'),station('risk-1',-8,4.1,'risk'),station('risk-2',-4,4.1,'risk'),station('meeting-1',4,4,'meeting',Math.PI/2),station('meeting-2',8,4,'meeting',-Math.PI/2),station('meeting-3',6,6,'meeting'),station('meeting-4',6,2,'meeting',0),station('lounge-1',-.7,8.8,'lounge'),station('lounge-2',.7,8.8,'lounge')];
export function reserveSeat(agentId:string,room:OfficeSeat['room'],occupied:Map<string,string>){const own=OFFICE_SEATS.find(s=>s.room===room&&occupied.get(s.id)===agentId);if(own)return own;for(const [id,owner] of occupied)if(owner===agentId)occupied.delete(id);const free=OFFICE_SEATS.find(s=>s.room===room&&!occupied.has(s.id));if(free)occupied.set(free.id,agentId);return free;}
export function agentTradeSummary(agent: Agent, operations: Operation[], prices: Record<string,number>) {
  const own = operations.filter(o=>o.agentId===agent.id);
  const active = own.find(o=>o.status==='open');
  const op = active ?? own.slice().sort((a,b)=>(b.closedAt??b.openedAt??0)-(a.closedAt??a.openedAt??0))[0];
  const mark = op ? prices[op.symbol] : undefined;
  const pnl = op && (op.exit!==undefined || mark!==undefined) ? netPnlOf(op,mark) : null;
  return { operating: agent.status==='trading' || Boolean(active), symbol: op?.symbol ?? null, pnl, simulated: op?.simulated ?? false, closed: op?.status==='closed', operationId:op?.id, at:op?.closedAt??op?.openedAt };
}
