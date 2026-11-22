import { z } from 'zod';
import { rsiSeries } from './backtest';
import type { Candle, Interval } from './market';
import { researchStrategies, type StrategyValidation } from './strategy-lab';

export interface NewsEvidence {
  title: string;
  link: string;
  source: string;
  date: string;
  summary: string;
  coins: string[];
}

export interface MonteCarloEvidence {
  paths: number;
  horizon: number;
  probUp: number;
  var95: number;
  p5: number;
  p50: number;
  p95: number;
}

export interface PositionEvidence {
  side: 'LONG' | 'SHORT';
  entry: number;
  pnlPct: number;
}

export interface AnalysisContext {
  symbol: string;
  interval: Interval;
  generatedAt: string;
  price: number;
  indicators: {
    rsi14: number;
    sma5: number;
    sma20: number;
    atrPct: number;
    volumeChangePct: number | null;
  };
  monteCarlo: MonteCarloEvidence;
  strategies: {
    id: string;
    label: string;
    validation: 'holdout' | 'insufficient';
    paperEligible: boolean;
    trainingReturnPct: number;
    testReturnPct: number;
    testDrawdownPct: number;
    testTrades: number;
  }[];
  news: (NewsEvidence & { assetMatch: boolean })[];
  position: PositionEvidence | null;
}

const intervalSeconds: Record<Interval, number> = { '1m': 60, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

export function closedCandles(candles: Candle[], interval: Interval, now = Date.now()): Candle[] {
  const seconds = intervalSeconds[interval];
  return candles.filter(c => Number.isFinite(c.time) && (c.time + seconds) * 1000 <= now);
}

/** Retrieves recent supplied headlines, prioritizing the tracked asset without inventing articles. */
export function retrieveNews(items: NewsEvidence[], symbol: string, limit = 6): (NewsEvidence & { assetMatch: boolean })[] {
  const asset = symbol.replace(/USDT$/i, '').toUpperCase();
  return items.map(item => ({
    ...item,
    title: item.title.slice(0, 300),
    summary: item.summary.slice(0, 500),
    assetMatch: item.coins.includes(asset),
  })).sort((a, b) => Number(b.assetMatch) - Number(a.assetMatch) || Date.parse(b.date) - Date.parse(a.date))
    .slice(0, limit);
}

export function strategyEvidence(results: StrategyValidation[]): AnalysisContext['strategies'] {
  return results.map(result => ({
    id: result.candidate.id,
    label: result.candidate.label,
    validation: result.validation,
    paperEligible: result.paperEligible,
    trainingReturnPct: result.training.returnPct,
    testReturnPct: result.holdout.returnPct,
    testDrawdownPct: result.holdout.maxDrawdownPct,
    testTrades: result.holdout.trades,
  }));
}

export function buildAnalysisContext(input: {
  candles: Candle[];
  symbol: string;
  interval: Interval;
  monteCarlo: MonteCarloEvidence;
  news: NewsEvidence[];
  position: PositionEvidence | null;
  feePct: number;
  slippagePct: number;
  now?: number;
}): AnalysisContext {
  const candles = closedCandles(input.candles, input.interval, input.now);
  if (candles.length < 240) throw new Error('Histórico fechado insuficiente para uma análise responsável.');
  const last = candles.at(-1);
  if (!last || !(last.close > 0)) throw new Error('Último preço inválido.');
  const closes = candles.map(c => c.close);
  const rsi = rsiSeries(closes, 14).at(-1);
  const ranges = candles.slice(-14).map((c, i, all) => {
    const index = candles.length - all.length + i;
    const previous = candles[index - 1]?.close ?? c.open;
    return Math.max(c.high - c.low, Math.abs(c.high - previous), Math.abs(c.low - previous));
  });
  const recentVolume = average(candles.slice(-20).map(c => c.volume));
  const previousVolume = average(candles.slice(-40, -20).map(c => c.volume));
  if (rsi === undefined || !Number.isFinite(rsi)) throw new Error('Indicadores indisponíveis.');
  return {
    symbol: input.symbol,
    interval: input.interval,
    generatedAt: new Date(input.now ?? Date.now()).toISOString(),
    price: last.close,
    indicators: {
      rsi14: rsi,
      sma5: average(closes.slice(-5)),
      sma20: average(closes.slice(-20)),
      atrPct: average(ranges) / last.close * 100,
      volumeChangePct: previousVolume > 0 ? (recentVolume / previousVolume - 1) * 100 : null,
    },
    monteCarlo: input.monteCarlo,
    strategies: strategyEvidence(researchStrategies(candles, input.feePct, input.slippagePct)),
    news: retrieveNews(input.news, input.symbol),
    position: input.position,
  };
}

export const AiAnalysisSchema = z.object({
  entry: z.enum(['LONG', 'SHORT', 'WAIT']),
  exit: z.enum(['CLOSE', 'HOLD', 'WAIT']),
  stopLossPct: z.number().min(0.05).max(10),
  takeProfitPct: z.number().min(0.05).max(20),
  confidence: z.number().min(0).max(1),
  summary: z.string().min(1).max(900),
  invalidation: z.string().min(1).max(400),
  riskNotes: z.array(z.string().max(300)).max(5),
  evidence: z.array(z.string().max(300)).max(12),
});
export type AiAnalysis = z.infer<typeof AiAnalysisSchema>;
