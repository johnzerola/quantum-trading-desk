import type { Operation } from './agents';
import type { Candle } from './market';
import { netPnlOf } from './trading';

export interface BotSettings { notional: number; takeProfitPct: number; stopLossPct: number; maxMinutes: number }
export const DEFAULT_BOT: BotSettings = { notional: 100, takeProfitPct: 1, stopLossPct: 0.5, maxMinutes: 5 };
export function validBot(s: BotSettings) {
  return Object.values(s).every(Number.isFinite) && s.notional > 0 && s.takeProfitPct > 0 && s.stopLossPct > 0 && s.maxMinutes >= 1 && s.maxMinutes <= 1440;
}
/** Closed candles only. Descriptive SMA trend, not an AI or profit guarantee. */
export function botSignal(candles: Candle[], now: number): 'LONG' | 'SHORT' | null {
  const closed = candles.filter(c => (c.time + 60) * 1000 <= now).slice(-20);
  const last = closed.at(-1);
  if (closed.length < 20 || !last || now - (last.time + 60) * 1000 > 120_000 || closed.some(c => !Number.isFinite(c.close) || c.close <= 0)) return null;
  const slow = closed.reduce((s, c) => s + c.close, 0) / 20;
  const fast = closed.slice(-5).reduce((s, c) => s + c.close, 0) / 5;
  const gap = (fast / slow - 1) * 100;
  return gap > 0.1 ? 'LONG' : gap < -0.1 ? 'SHORT' : null;
}
export function botExit(op: Operation, price: number, now: number): string | null {
  const managed = op.paperBot || op.stopLossPct !== undefined || op.takeProfitPct !== undefined || op.maxHoldMs !== undefined;
  if (!op.simulated || !managed || op.status !== 'open' || !(price > 0) || !Number.isFinite(price)) return null;
  const pnl = netPnlOf(op, price);
  if (pnl === null) return null;
  const pct = pnl / (op.entry * op.quantity) * 100;
  if (pct <= -(op.stopLossPct ?? DEFAULT_BOT.stopLossPct)) return 'Stop de perda';
  if (pct >= (op.takeProfitPct ?? DEFAULT_BOT.takeProfitPct)) return 'Meta de ganho';
  if (op.openedAt !== undefined && now - op.openedAt >= (op.maxHoldMs ?? DEFAULT_BOT.maxMinutes * 60_000)) return 'Tempo máximo';
  return null;
}
/** Continuous mode: an idle agent with no fresh signal re-enters in its strategy direction after this pause. */
export const CONTINUOUS_REENTRY_MS = 5 * 60_000;
export function shouldReenter(lastActivityAt: number | undefined, now: number): boolean {
  return now - (lastActivityAt ?? 0) >= CONTINUOUS_REENTRY_MS;
}
