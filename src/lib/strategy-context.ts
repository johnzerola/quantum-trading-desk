import { buildAnalysisContext, closedCandles, type NewsEvidence } from './analysis';
import { fetchKlines } from './market';
import { bootstrapBatch, estimateParams, MONTE_CARLO_PATHS, summarize } from './montecarlo';

/** Shared, on-demand evidence for single and batch AI strategy generation. */
export async function prepareStrategyContext(input: {
  symbol: string;
  feePct: number;
  slippagePct: number;
  news: NewsEvidence[];
  onPhase?: (phase: string) => void;
}) {
  input.onPhase?.('Carregando candles reais e notícias…');
  const raw = await fetchKlines(input.symbol, '1h', 500);
  const candles = closedCandles(raw, '1h');
  input.onPhase?.('Validando candidatas e calculando 10.000 cenários…');
  const { last, returns } = estimateParams(candles);
  const finals: number[] = [];
  for (let done = 0; done < MONTE_CARLO_PATHS; done += 250) {
    for (const path of bootstrapBatch(last, returns, 24, 250)) {
      const value = path.at(-1);
      if (value !== undefined) finals.push(value);
    }
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  const mc = summarize(finals, last);
  return buildAnalysisContext({
    candles, symbol: input.symbol, interval: '1h',
    monteCarlo: { paths: MONTE_CARLO_PATHS, horizon: 24, probUp: mc.probUp, var95: Math.max(0, mc.var95), p5: mc.p5, p50: mc.p50, p95: mc.p95 },
    news: input.news, position: null, feePct: input.feePct, slippagePct: input.slippagePct,
  });
}
