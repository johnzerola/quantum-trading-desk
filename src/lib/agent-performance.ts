import type { Operation } from './agents';
import { netPnlOf, type Marks } from './trading';

export interface AgentPerformance {
  agentId: string; trades: number; wins: number; losses: number; winRate: number;
  realized: number; unrealized: number; invested: number; roiPct: number; open: Operation | null; lastClosedAt: number | null;
}

/**
 * Per-agent live scoreboard from virtual operations. A win is a closed trade with net P&L > 0 (after fees);
 * ROI = realized net / notional used in closed trades (entry × quantity), in %.
 */
export function agentPerformance(ops: Operation[], marks: Marks, agentIds: string[]): AgentPerformance[] {
  return agentIds.map(agentId => {
    const mine = ops.filter(o => o.simulated && o.agentId === agentId);
    const closed = mine.filter(o => o.status === 'closed');
    const pnls = closed.map(o => netPnlOf(o) ?? 0);
    const open = mine.find(o => o.status === 'open') ?? null;
    const mark = open ? marks[open.symbol] : undefined;
    const invested = closed.reduce((s, o) => s + o.entry * o.quantity, 0);
    const realized = pnls.reduce((s, v) => s + v, 0);
    const wins = pnls.filter(v => v > 0).length;
    return {
      agentId, trades: closed.length, wins, losses: closed.length - wins, winRate: closed.length ? wins / closed.length : 0,
      realized, unrealized: open && mark !== undefined ? netPnlOf(open, mark) ?? 0 : 0, invested,
      roiPct: invested > 0 ? (realized / invested) * 100 : 0, open,
      lastClosedAt: closed.reduce<number | null>((m, o) => Math.max(m ?? 0, o.closedAt ?? 0) || m, null),
    };
  });
}
