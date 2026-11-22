import { backtestBreakout, backtestRsi, backtestSmaCross, type BacktestResult } from './backtest';
import type { Candle } from './market';

export type StrategyFamily = 'sma' | 'rsi' | 'breakout';
export interface StrategyCandidate {
  id: string;
  family: StrategyFamily;
  label: string;
  params: Record<string, number>;
}
export interface StrategyValidation {
  candidate: StrategyCandidate;
  training: Omit<BacktestResult, 'equity'>;
  holdout: Omit<BacktestResult, 'equity'>;
  validation: 'holdout' | 'insufficient';
  paperEligible: boolean;
}

const candidates: StrategyCandidate[] = [
  ...[5, 10, 20].flatMap(fast => [20, 30, 60].filter(slow => fast < slow).map(slow => ({
    id: `sma-${fast}-${slow}`, family: 'sma' as const, label: `Médias ${fast}/${slow}`, params: { fast, slow },
  }))),
  ...[25, 30, 35].flatMap(low => [55, 60, 65].map(high => ({
    id: `rsi-${low}-${high}`, family: 'rsi' as const, label: `RSI 14 · ${low}/${high}`, params: { low, high },
  }))),
  ...[10, 20, 40].map(period => ({
    id: `breakout-${period}`, family: 'breakout' as const, label: `Rompimento ${period}/${Math.max(2, Math.floor(period / 2))}`, params: { period },
  })),
];

function evaluate(candidate: StrategyCandidate, candles: Candle[], feePct: number, slippagePct: number): BacktestResult {
  if (candidate.family === 'sma') return backtestSmaCross(candles, candidate.params['fast'], candidate.params['slow'], feePct, slippagePct);
  if (candidate.family === 'rsi') return backtestRsi(candles, 14, candidate.params['low'], candidate.params['high'], feePct, slippagePct);
  return backtestBreakout(candles, candidate.params['period'], feePct, slippagePct);
}

function compact(result: BacktestResult): Omit<BacktestResult, 'equity'> {
  const { equity: _equity, ...metrics } = result;
  return metrics;
}

/** Selection uses training data only; the final 30% remains untouched until evaluation. */
function trainingScore(result: BacktestResult): number {
  if (result.trades < 2) return -1_000 + result.trades;
  return result.returnPct - result.maxDrawdownPct * 0.35;
}

/**
 * Searches a small, fixed grid and reports genuine holdout results. A positive result is only
 * a paper-trading candidate, never evidence of future profit or permission for real orders.
 */
export function researchStrategies(candles: Candle[], feePct = 0.1, slippagePct = 0.05): StrategyValidation[] {
  if (candles.length < 240) throw new Error('São necessários pelo menos 240 candles reais para treino e validação.');
  if (candles.some((c, i) => ![c.open, c.high, c.low, c.close, c.time].every(Number.isFinite) || c.close <= 0 || (i > 0 && c.time <= (candles[i - 1]?.time ?? Infinity)))) {
    throw new Error('Candles inválidos ou fora de ordem.');
  }
  const split = Math.floor(candles.length * 0.7);
  const training = candles.slice(0, split);
  const holdout = candles.slice(split);
  const families: StrategyFamily[] = ['sma', 'rsi', 'breakout'];
  return families.map(family => {
    const ranked = candidates.filter(c => c.family === family).map(candidate => ({
      candidate,
      result: evaluate(candidate, training, feePct, slippagePct),
    })).sort((a, b) => trainingScore(b.result) - trainingScore(a.result));
    const selected = ranked[0];
    if (!selected) throw new Error(`Nenhuma candidata ${family}.`);
    const test = evaluate(selected.candidate, holdout, feePct, slippagePct);
    return {
      candidate: selected.candidate,
      training: compact(selected.result),
      holdout: compact(test),
      validation: test.trades >= 3 ? 'holdout' : 'insufficient',
      paperEligible: test.trades >= 3 && test.returnPct > 0 && test.maxDrawdownPct <= 20,
    };
  });
}
