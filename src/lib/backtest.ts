// Pure historical backtest: moving-average crossover on real candles, long-only, with fees.
import type { Candle } from "./market";

export interface BacktestResult { trades: number; wins: number; winRate: number | null; returnPct: number; buyHoldPct: number; maxDrawdownPct: number; equity: number[] }

const sma = (xs: number[], n: number, i: number) => { let s = 0; for (let k = i - n + 1; k <= i; k++) s += xs[k]!; return s / n; };

export function backtestSmaCross(candles: Candle[], fast = 10, slow = 30, feePct = 0.1, slippagePct = 0): BacktestResult {
  if (fast >= slow) throw new Error("A média rápida precisa ser menor que a lenta");
  if (candles.length < slow + 2) throw new Error("Histórico insuficiente para o teste");
  const close = candles.map((c) => c.close);
  const fee = feePct / 100, slip = slippagePct / 100;
  let cash = 1, units = 0, entry = 0, trades = 0, wins = 0, peak = 1, maxDd = 0;
  const equity: number[] = [];
  for (let i = slow; i < close.length; i++) {
    const px = close[i]!;
    const up = sma(close, fast, i) > sma(close, slow, i);
    const wasUp = sma(close, fast, i - 1) > sma(close, slow, i - 1);
    if (up && !wasUp && units === 0) { const buy = px * (1 + slip); units = (cash * (1 - fee)) / buy; entry = buy; cash = 0; }
    else if (!up && wasUp && units > 0) { const sell = px * (1 - slip); cash = units * sell * (1 - fee); trades++; if (sell * (1 - fee) ** 2 > entry) wins++; units = 0; }
    const eq = cash + units * px;
    equity.push(eq); peak = Math.max(peak, eq); maxDd = Math.max(maxDd, (peak - eq) / peak);
  }
  const last = close[close.length - 1]!;
  if (units > 0) { const sell = last * (1 - slip); cash = units * sell * (1 - fee); trades++; if (sell * (1 - fee) ** 2 > entry) wins++; }
  return { trades, wins, winRate: trades ? wins / trades : null, returnPct: (cash - 1) * 100, buyHoldPct: (last / close[slow]! - 1) * 100, maxDrawdownPct: maxDd * 100, equity };
}

// ---- Generic long-only engine + extra classic strategies ----
type Signal = "buy" | "sell" | null;
function runSignals(candles: Candle[], warmup: number, signal: (i: number, inPos: boolean) => Signal, feePct = 0.1, slippagePct = 0): BacktestResult {
  if (candles.length < warmup + 2) throw new Error("Histórico insuficiente para o teste");
  const close = candles.map((c) => c.close);
  const fee = feePct / 100, slip = slippagePct / 100;
  let cash = 1, units = 0, entry = 0, trades = 0, wins = 0, peak = 1, maxDd = 0;
  const equity: number[] = [];
  for (let i = warmup; i < close.length; i++) {
    const px = close[i]!;
    const s = signal(i, units > 0);
    if (s === "buy" && units === 0) { const buy = px * (1 + slip); units = (cash * (1 - fee)) / buy; entry = buy; cash = 0; }
    else if (s === "sell" && units > 0) { const sell = px * (1 - slip); cash = units * sell * (1 - fee); trades++; if (sell * (1 - fee) ** 2 > entry) wins++; units = 0; }
    const eq = cash + units * px;
    equity.push(eq); peak = Math.max(peak, eq); maxDd = Math.max(maxDd, (peak - eq) / peak);
  }
  const last = close[close.length - 1]!;
  if (units > 0) { const sell = last * (1 - slip); cash = units * sell * (1 - fee); trades++; if (sell * (1 - fee) ** 2 > entry) wins++; }
  return { trades, wins, winRate: trades ? wins / trades : null, returnPct: (cash - 1) * 100, buyHoldPct: (last / close[warmup]! - 1) * 100, maxDrawdownPct: maxDd * 100, equity };
}

/** Wilder RSI series (NaN during warmup). */
export function rsiSeries(close: number[], n = 14): number[] {
  const out = new Array<number>(close.length).fill(NaN);
  let g = 0, l = 0;
  for (let i = 1; i < close.length; i++) {
    const d = close[i]! - close[i - 1]!;
    const up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) { g += up / n; l += dn / n; if (i < n) continue; }
    else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; }
    out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  }
  return out;
}

/** Mean reversion: buy when RSI < low, sell when RSI > high. */
export function backtestRsi(candles: Candle[], n = 14, low = 30, high = 55, feePct = 0.1, slippagePct = 0): BacktestResult {
  if (low >= high) throw new Error("O nível de compra precisa ser menor que o de venda");
  const r = rsiSeries(candles.map((c) => c.close), n);
  return runSignals(candles, n + 1, (i) => (r[i]! < low ? "buy" : r[i]! > high ? "sell" : null), feePct, slippagePct);
}

/** Trend breakout (Donchian/Turtle): buy above N-bar high, sell below N/2-bar low. */
export function backtestBreakout(candles: Candle[], n = 20, feePct = 0.1, slippagePct = 0): BacktestResult {
  const exitN = Math.max(2, Math.floor(n / 2));
  return runSignals(candles, n, (i) => {
    let hi = -Infinity, lo = Infinity;
    for (let k = i - n; k < i; k++) hi = Math.max(hi, candles[k]!.high);
    for (let k = i - exitN; k < i; k++) lo = Math.min(lo, candles[k]!.low);
    const c = candles[i]!.close;
    return c > hi ? "buy" : c < lo ? "sell" : null;
  }, feePct, slippagePct);
}

export type StrategyId = "sma" | "rsi" | "breakout";
export const STRATEGIES: Record<StrategyId, { label: string; hint: string }> = {
  sma: { label: "Cruzamento de médias", hint: "Segue tendência: compra quando a média rápida cruza acima da lenta." },
  rsi: { label: "Reversão por RSI", hint: "Compra sobrevenda (RSI baixo) e vende na recuperação. Funciona melhor em mercado lateral." },
  breakout: { label: "Rompimento (Donchian)", hint: "Compra quando rompe a máxima de N candles; sai quando perde a mínima de N/2." },
};
