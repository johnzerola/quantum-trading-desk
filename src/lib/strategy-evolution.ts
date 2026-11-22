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

export interface EvolutionEvent { at: number; agentId: string; from: string; to: string; toName: string; reason: string; refined: boolean }

/** Improved variant: tighter stop and take-profit ≥ 1.5× stop (Schwager), keeping validated rules. */
export function refineStrategy(base: TradingStrategy, generation: number): TradingStrategy {
  const stop = Math.max(0.05, Math.round(base.stopLossPct * 0.85 * 100) / 100);
  const target = Math.min(20, Math.max(base.takeProfitPct, Math.round(stop * 1.5 * 100) / 100));
  const root = base.id.replace(/-g\d+$/, '');
  return { ...base, id: `${root}-g${generation}`, name: `${base.name.replace(/ · g\d+$/, '')} · g${generation}`.slice(0, 60), stopLossPct: stop, takeProfitPct: target };
}

/**
 * Team evolution: every agent whose strategy is poor adopts the team's best proven strategy;
 * when none is proven, the team best-by-net (or own) strategy is refined into a new generation.
 * Pure: callers persist returned library/assignments; the change applies to the very next entry.
 */
export function evolveTeam(ops: Operation[], library: TradingStrategy[], assignments: Record<string, string>, agentIds: string[], now: number) {
  let lib = [...library];
  const next = { ...assignments };
  const events: EvolutionEvent[] = [];
  for (const agentId of agentIds) {
    if (ops.some(o => o.agentId === agentId && o.status === 'open')) continue;
    const currentId = next[agentId];
    if (!currentId) continue;
    const stats = statsFor(ops, currentId, agentId);
    if (!isPoor(stats)) continue;
    const reason = `${stats.trades} ops, ${Math.round(stats.winRate * 100)}% acerto, ${stats.net.toFixed(2)} USDT`;
    let target = pickReplacement(ops, lib, currentId);
    let refined = false;
    if (!target) {
      const ranked = lib.map(s => ({ s, st: statsFor(ops, s.id) })).filter(x => x.st.trades > 0).sort((a, b) => b.st.net - a.st.net);
      const base = ranked[0]?.s ?? lib.find(s => s.id === currentId);
      if (!base) continue;
      const gen = Number(base.id.match(/-g(\d+)$/)?.[1] ?? 0) + 1;
      target = lib.find(s => s.id === refineStrategy(base, gen).id) ?? refineStrategy(base, gen);
      if (!lib.some(s => s.id === target!.id)) lib = [...lib, target];
      refined = true;
    }
    next[agentId] = target.id;
    events.push({ at: now, agentId, from: currentId, to: target.id, toName: target.name, reason, refined });
  }
  return { library: lib, assignments: next, events };
}
