import { operationPnl, type Agent, type Operation } from './agents';
export const TRADING_SEATS = [{x:70,y:20.6},{x:90,y:20.6}];
export function tradingSeat(index:number) { return TRADING_SEATS[index % TRADING_SEATS.length] ?? TRADING_SEATS[0]; }
export function agentTradeSummary(agent: Agent, operations: Operation[], prices: Record<string,number>) {
  const own = operations.filter(o=>o.agentId===agent.id);
  const active = own.find(o=>o.status==='open');
  const op = active ?? own[0];
  const mark = op ? prices[op.symbol] : undefined;
  const pnl = op && (op.exit!==undefined || mark!==undefined) ? operationPnl(op,mark??op.entry) : null;
  return { operating: agent.status==='trading' || Boolean(active), symbol: op?.symbol ?? null, pnl, simulated: op?.simulated ?? false, closed: op?.status==='closed' };
}
