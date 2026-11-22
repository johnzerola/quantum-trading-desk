import { StrategySchema, type TradingStrategy } from './strategies';

/** Row shape of `trading_strategies` in docs/database-schema.sql (snake_case, ready to insert). */
export interface StrategyRow {
  id: string; name: string; origin: 'manual' | 'ai'; kind: TradingStrategy['kind']; side: TradingStrategy['side'];
  fast: number; slow: number; rsi_period: number; rsi_entry: number; rsi_exit: number;
  breakout_entry: number; breakout_exit: number; notional_usdt: number;
  stop_loss_pct: number; take_profit_pct: number; max_minutes: number;
}
export interface AssignmentRow { agent_id: string; strategy_id: string }

export function strategyToRow(s: TradingStrategy): StrategyRow {
  return { id: s.id, name: s.name, origin: s.origin, kind: s.kind, side: s.side, fast: s.fast, slow: s.slow,
    rsi_period: s.rsiPeriod, rsi_entry: s.rsiEntry, rsi_exit: s.rsiExit, breakout_entry: s.breakoutEntry,
    breakout_exit: s.breakoutExit, notional_usdt: s.notional, stop_loss_pct: s.stopLossPct,
    take_profit_pct: s.takeProfitPct, max_minutes: s.maxMinutes };
}

/** Validates a DB row back into a strategy; invalid rows return null instead of reaching agents. */
export function strategyFromRow(r: StrategyRow): TradingStrategy | null {
  const parsed = StrategySchema.safeParse({ id: r.id, name: r.name, origin: r.origin, kind: r.kind, side: r.side,
    fast: Number(r.fast), slow: Number(r.slow), rsiPeriod: Number(r.rsi_period), rsiEntry: Number(r.rsi_entry),
    rsiExit: Number(r.rsi_exit), breakoutEntry: Number(r.breakout_entry), breakoutExit: Number(r.breakout_exit),
    notional: Number(r.notional_usdt), stopLossPct: Number(r.stop_loss_pct), takeProfitPct: Number(r.take_profit_pct),
    maxMinutes: Number(r.max_minutes) });
  return parsed.success ? parsed.data : null;
}

const q = (v: string | number) => typeof v === 'number' ? String(v) : `'${v.replace(/'/g, "''")}'`;

/** Idempotent SQL (upsert) for manual strategies + agent assignments; run after creating the schema. */
export function migrationSql(strategies: TradingStrategy[], assignments: Record<string, string>, onlyManual = true): string {
  const chosen = strategies.filter(s => !onlyManual || s.origin === 'manual');
  const ids = new Set(chosen.map(s => s.id));
  const lines = ['-- Estratégias exportadas do Trade Office (simuladas, nunca ordens reais)', 'begin;'];
  for (const s of chosen) {
    const row = strategyToRow(s);
    const cols = Object.keys(row);
    lines.push(`insert into trading_strategies (${cols.join(', ')}) values (${Object.values(row).map(q).join(', ')}) on conflict (id) do update set ${cols.filter(c => c !== 'id').map(c => `${c} = excluded.${c}`).join(', ')}, updated_at = now();`);
  }
  for (const [agent, strategy] of Object.entries(assignments)) {
    if (ids.has(strategy)) lines.push(`insert into agent_strategy_assignments (agent_id, strategy_id) values (${q(agent)}, ${q(strategy)}) on conflict (agent_id) do update set strategy_id = excluded.strategy_id, updated_at = now();`);
  }
  lines.push('commit;');
  return lines.join('\n');
}
