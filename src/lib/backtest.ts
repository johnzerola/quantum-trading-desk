// Pure historical backtest: moving-average crossover on real candles, long-only, with fees.
import type { Candle } from "./market";

export interface BacktestResult { trades: number; wins: number; winRate: number | null; returnPct: number; buyHoldPct: number; maxDrawdownPct: number; equity: number[] }

const sma = (xs: number[], n: number, i: number) => { let s = 0; for (let k = i - n + 1; k <= i; k++) s += xs[k]!; return s / n; };

export function backtestSmaCross(candles: Candle[], fast = 10, slow = 30, feePct = 0.1): BacktestResult {
  if (fast >= slow) throw new Error("A média rápida precisa ser menor que a lenta");
  if (candles.length < slow + 2) throw new Error("Histórico insuficiente para o teste");
  const close = candles.map((c) => c.close);
  const fee = feePct / 100;
  let cash = 1, units = 0, entry = 0, trades = 0, wins = 0, peak = 1, maxDd = 0;
  const equity: number[] = [];
  for (let i = slow; i < close.length; i++) {
    const px = close[i]!;
    const up = sma(close, fast, i) > sma(close, slow, i);
    const wasUp = sma(close, fast, i - 1) > sma(close, slow, i - 1);
    if (up && !wasUp && units === 0) { units = (cash * (1 - fee)) / px; entry = px; cash = 0; }
    else if (!up && wasUp && units > 0) { cash = units * px * (1 - fee); trades++; if (px * (1 - fee) ** 2 > entry) wins++; units = 0; }
    const eq = cash + units * px;
    equity.push(eq); peak = Math.max(peak, eq); maxDd = Math.max(maxDd, (peak - eq) / peak);
  }
  const last = close[close.length - 1]!;
  if (units > 0) { cash = units * last * (1 - fee); trades++; if (last * (1 - fee) ** 2 > entry) wins++; }
  return { trades, wins, winRate: trades ? wins / trades : null, returnPct: (cash - 1) * 100, buyHoldPct: (last / close[slow]! - 1) * 100, maxDrawdownPct: maxDd * 100, equity };
}
