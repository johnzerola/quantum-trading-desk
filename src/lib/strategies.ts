import { z } from 'zod';
import { rsiSeries } from './backtest';
import type { Candle } from './market';
import type { BotSettings } from './paper-bot';

const StrategyFields = {
  name: z.string().trim().min(2).max(60),
  kind: z.enum(['sma', 'rsi', 'breakout']),
  side: z.enum(['LONG', 'SHORT']),
  fast: z.number().int().min(2).max(100),
  slow: z.number().int().min(3).max(200),
  rsiPeriod: z.number().int().min(2).max(50),
  rsiEntry: z.number().min(1).max(49),
  rsiExit: z.number().min(51).max(99),
  breakoutEntry: z.number().int().min(2).max(200),
  breakoutExit: z.number().int().min(2).max(100),
  notional: z.number().positive().finite().max(1_000_000),
  stopLossPct: z.number().min(0.05).max(10),
  takeProfitPct: z.number().min(0.05).max(20),
  maxMinutes: z.number().int().min(1).max(1440),
};

function validateRules(value: { kind: string; fast: number; slow: number; rsiEntry: number; rsiExit: number; breakoutEntry: number; breakoutExit: number }, ctx: z.RefinementCtx) {
  if (value.kind === 'sma' && value.fast >= value.slow) ctx.addIssue({ code: 'custom', message: 'A média rápida precisa ser menor que a lenta.' });
  if (value.kind === 'rsi' && value.rsiEntry >= value.rsiExit) ctx.addIssue({ code: 'custom', message: 'O RSI de entrada precisa ser menor que o de saída.' });
  if (value.kind === 'breakout' && value.breakoutExit > value.breakoutEntry) ctx.addIssue({ code: 'custom', message: 'A saída do rompimento não pode usar mais candles que a entrada.' });
}

export const StrategySchema = z.object({
  id: z.string().min(1).max(80),
  ...StrategyFields,
  origin: z.enum(['manual', 'ai']),
}).superRefine(validateRules);
export type TradingStrategy = z.infer<typeof StrategySchema>;

export const AiStrategySchema = z.object({
  ...StrategyFields,
  rationale: z.string().min(1).max(900),
  evidence: z.array(z.string().max(300)).max(12),
}).superRefine(validateRules);
export type AiStrategy = z.infer<typeof AiStrategySchema>;

export const DEFAULT_STRATEGY: TradingStrategy = {
  id: 'default-sma', name: 'Médias 5/20', kind: 'sma', side: 'LONG', origin: 'manual',
  fast: 5, slow: 20, rsiPeriod: 14, rsiEntry: 30, rsiExit: 55,
  breakoutEntry: 20, breakoutExit: 10, notional: 100,
  stopLossPct: 0.5, takeProfitPct: 1, maxMinutes: 5,
};

export function legacyStrategy(kind: 'sma' | 'rsi' | 'breakout'): TradingStrategy {
  return {
    ...DEFAULT_STRATEGY, id: `legacy-${kind}`, name: kind === 'sma' ? 'Médias 5/20' : kind === 'rsi' ? 'RSI 14 · 30/55' : 'Rompimento 20/10', kind,
  };
}

export function strategySettings(strategy: TradingStrategy): BotSettings {
  return { notional: strategy.notional, stopLossPct: strategy.stopLossPct, takeProfitPct: strategy.takeProfitPct, maxMinutes: strategy.maxMinutes };
}

export function strategySummary(strategy: TradingStrategy): string {
  if (strategy.kind === 'sma') return `Médias ${strategy.fast}/${strategy.slow} · cruzamento`;
  if (strategy.kind === 'rsi') return `RSI ${strategy.rsiPeriod} · ${strategy.rsiEntry}/${strategy.rsiExit}`;
  return `Rompimento ${strategy.breakoutEntry}/${strategy.breakoutExit}`;
}

export function strategyWarmup(strategy: TradingStrategy): number {
  if (strategy.kind === 'sma') return strategy.slow + 1;
  if (strategy.kind === 'rsi') return strategy.rsiPeriod + 1;
  return Math.max(strategy.breakoutEntry, strategy.breakoutExit) + 1;
}

export interface StrategyDecision { entry: boolean; exit: boolean }

/** Pure rules on candles that the caller has already closed; index is the decision candle. */
export function createStrategyEvaluator(candles: Candle[], strategy: TradingStrategy) {
  const closes = candles.map(c => c.close);
  const rsi = strategy.kind === 'rsi' ? rsiSeries(closes, strategy.rsiPeriod) : [];
  const average = (index: number, period: number) => {
    let total = 0;
    for (let i = index - period + 1; i <= index; i++) total += closes[i] ?? NaN;
    return total / period;
  };
  return (index: number): StrategyDecision => {
    if (index < 1 || index >= candles.length) return { entry: false, exit: false };
    const short = strategy.side === 'SHORT';
    if (strategy.kind === 'sma') {
      if (index < strategy.slow) return { entry: false, exit: false };
      const fast = average(index, strategy.fast), slow = average(index, strategy.slow);
      const previousFast = average(index - 1, strategy.fast), previousSlow = average(index - 1, strategy.slow);
      const bullish = fast > slow && previousFast <= previousSlow;
      const bearish = fast < slow && previousFast >= previousSlow;
      return { entry: short ? bearish : bullish, exit: short ? bullish : bearish };
    }
    if (strategy.kind === 'rsi') {
      const value = rsi[index];
      if (value === undefined || !Number.isFinite(value)) return { entry: false, exit: false };
      return { entry: short ? value > strategy.rsiExit : value < strategy.rsiEntry, exit: short ? value < strategy.rsiEntry : value > strategy.rsiExit };
    }
    const period = strategy.breakoutEntry, exitPeriod = strategy.breakoutExit;
    if (index < Math.max(period, exitPeriod)) return { entry: false, exit: false };
    const previous = candles.slice(Math.max(0, index - period), index);
    const previousExit = candles.slice(Math.max(0, index - exitPeriod), index);
    const high = Math.max(...previous.map(c => c.high)), low = Math.min(...previous.map(c => c.low));
    const exitHigh = Math.max(...previousExit.map(c => c.high)), exitLow = Math.min(...previousExit.map(c => c.low));
    const close = closes[index] ?? NaN;
    return { entry: short ? close < low : close > high, exit: short ? close > exitHigh : close < exitLow };
  };
}

/** Latest live decision; stale or unfinished candles never produce an entry. */
export function evaluateLatestStrategy(candles: Candle[], strategy: TradingStrategy, now = Date.now(), intervalSeconds = 60): StrategyDecision | null {
  const closed = candles.filter(c => Number.isFinite(c.close) && c.close > 0 && (c.time + intervalSeconds) * 1000 <= now);
  const last = closed.at(-1);
  if (!last || closed.length < strategyWarmup(strategy) || now - (last.time + intervalSeconds) * 1000 > intervalSeconds * 2000) return null;
  return createStrategyEvaluator(closed, strategy)(closed.length - 1);
}

export function strategyFromAi(draft: AiStrategy, id: string): TradingStrategy {
  const { rationale: _rationale, evidence: _evidence, ...fields } = draft;
  return StrategySchema.parse({ ...fields, id, origin: 'ai' });
}
