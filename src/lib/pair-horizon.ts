import type { BankOrder } from './bank-sync';
import type { Candle } from './market';
import { simulateHistory, type HistoricalResult, type HistoricalSettings } from './historical-simulation';
import type { TradingStrategy } from './strategies';

export const LAB_PAIRS = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT'] as const;
export const HORIZON_MONTHS = [1, 3, 6, 12] as const;
export type TradeStyle = 'day' | 'swing';

export const STYLE_BRIEF: Record<TradeStyle, string> = {
  day: 'DAY TRADE: entradas e saídas no mesmo dia, stop curto (até 2%), meta até 4% e tempo máximo de no máximo 480 minutos.',
  swing: 'SWING TRADE: posições de um ou mais dias, stop de 1,5% a 6%, meta de 3% a 15% e tempo máximo de 1440 minutos.',
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Forces AI output into the chosen horizon so day and swing tactics stay comparable. */
export function fitStyle(strategy: TradingStrategy, style: TradeStyle): TradingStrategy {
  return style === 'day'
    ? { ...strategy, stopLossPct: clamp(strategy.stopLossPct, 0.2, 2), takeProfitPct: clamp(strategy.takeProfitPct, 0.3, 4), maxMinutes: clamp(strategy.maxMinutes, 15, 480) }
    : { ...strategy, stopLossPct: clamp(strategy.stopLossPct, 1.5, 6), takeProfitPct: clamp(strategy.takeProfitPct, 3, 15), maxMinutes: 1440 };
}

export interface MonthBalance { month: string; balance: number; changePct: number }

/** Last equity of each calendar month (UTC), with change against the previous month-end. */
export function monthlyBalances(curve: HistoricalResult['curve'], initial: number): MonthBalance[] {
  const ends = new Map<string, number>();
  for (const point of curve) ends.set(new Date(point.time * 1000).toISOString().slice(0, 7), point.equity);
  let previous = initial;
  return [...ends].map(([month, balance]) => { const row = { month, balance, changePct: (balance / previous - 1) * 100 }; previous = balance; return row; });
}

export interface MonthRealized { month: string; net: number; accumulated: number; trades: number }

/** Closed runner orders grouped by close month with running accumulated net result. */
export function monthlyRealized(orders: BankOrder[]): MonthRealized[] {
  const byMonth = new Map<string, { net: number; trades: number }>();
  for (const o of orders) {
    if (!o.closedAt || typeof o.netPnl !== 'number' || !Number.isFinite(o.netPnl)) continue;
    const month = new Date(o.closedAt).toISOString().slice(0, 7);
    const row = byMonth.get(month) ?? { net: 0, trades: 0 };
    row.net += o.netPnl; row.trades++; byMonth.set(month, row);
  }
  let accumulated = 0;
  return [...byMonth].sort(([a], [b]) => a.localeCompare(b)).map(([month, row]) => { accumulated += row.net; return { month, ...row, accumulated }; });
}

export interface LabEntry { agentId: string; agentName: string; symbol: string; style: TradeStyle; strategy: TradingStrategy }
export interface LabRun extends LabEntry { months: number; result: HistoricalResult }

/** Each tactic runs alone on its own pair for every horizon, ending on the same date. */
export function runHorizonGrid(candles: Record<string, Candle[]>, entries: LabEntry[], base: Omit<HistoricalSettings, 'symbol' | 'start' | 'strategy' | 'agentId'>, horizons: readonly number[] = HORIZON_MONTHS): LabRun[] {
  return entries.flatMap(entry => horizons.flatMap(months => {
    const series = candles[entry.symbol];
    if (!series) return [];
    const start = base.end - months * 30 * 86_400_000;
    try { return [{ ...entry, months, result: simulateHistory(series, { ...base, symbol: entry.symbol, start, strategy: entry.strategy, agentId: entry.agentId }) }]; }
    catch { return []; }
  }));
}
