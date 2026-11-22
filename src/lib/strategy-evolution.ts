import type { Operation } from './agents';
import { netPnlOf } from './trading';
import type { TradingStrategy } from './strategies';

export const EVOLUTION = { minTrades: 5, window: 10, minWinRate: 0.4 } as const;
export interface StrategyStats { trades: number; net: number; winRate: number }

export function statsFor(ops: Operation[], strategyId: string, agentId?: string): StrategyStats {
  const closed = ops.filter(o => o.simulated && o.status === 'closed' && o.strategyId === strategyId && (!agentId || o.agentId === agentId))
    .sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0)).slice(0, EVOLUTION.window);
  const pnls = closed.map(o => netPnlOf(o) ?? 0);
  return { trades: pnls.length, net: pnls.reduce((s, v) => s + v, 0), winRate: pnls.length ? pnls.filter(v => v > 0).length / pnls.length : 0 };
}

/** Poor = enough recent trades, net loss and low hit rate. */
export function isPoor(s: StrategyStats): boolean {
  return s.trades >= EVOLUTION.minTrades && s.net < 0 && s.winRate < EVOLUTION.minWinRate;
}

/**
 * Picks a replacement: best proven strategy (net > 0, ≥ minTrades, any agent), else an untested one.
 * Returns null when nothing is clearly better, so the agent keeps its strategy.
 */
export function pickReplacement(ops: Operation[], library: TradingStrategy[], currentId: string): TradingStrategy | null {
  const others = library.filter(s => s.id !== currentId);
  const proven = others.map(s => ({ s, st: statsFor(ops, s.id) })).filter(x => x.st.trades >= EVOLUTION.minTrades && x.st.net > 0).sort((a, b) => b.st.net - a.st.net);
  if (proven[0]) return proven[0].s;
  return others.find(s => statsFor(ops, s.id).trades === 0) ?? null;
}
