import { describe, expect, it } from 'vitest';
import { bootstrapBatch, estimateParams, MONTE_CARLO_PATHS, simulateBatch, summarize } from '@/lib/montecarlo';

describe('Monte Carlo', () => {
  it('generates exactly 10,000 complete paths', () => {
    expect(MONTE_CARLO_PATHS).toBe(10_000);
    const paths = simulateBatch(100, 0, 0, 6, MONTE_CARLO_PATHS);
    expect(paths).toHaveLength(10_000);
    expect(paths.every(p => p.length === 7 && p[6] === 100)).toBe(true);
    expect(summarize(paths.map(p => p[6]), 100).p50).toBe(100);
  });
  it('does not subtract the volatility correction twice from mean log-return', () => {
    const p = simulateBatch(100, 0.01, 0.2, 2, 1, () => 0)[0];
    expect(p[2]).toBeCloseTo(100 * Math.exp(0.02), 10);
  });
  it('estimates mean log-return and population volatility per candle', () => {
    const candles = [100, 110, 121].map(close => ({ close, time: 0, open: close, high: close, low: close, volume: 0 }));
    const p = estimateParams(candles);
    expect(p.mu).toBeCloseTo(Math.log(1.1), 12);
    expect(p.sigma).toBeCloseTo(0, 12);
    expect(p.last).toBe(121);
  });
  it('bootstrap resamples actual historical log-returns', () => {
    const paths = bootstrapBatch(100, [Math.log(1.1), Math.log(0.9)], 2, 2, () => 0.75);
    expect(paths[0][2]).toBeCloseTo(81, 10);
    expect(paths).toHaveLength(2);
  });
  it('rejects empty or non-finite summaries', () => {
    expect(() => summarize([], 100)).toThrow();
    expect(() => summarize([NaN], 100)).toThrow();
    expect(() => simulateBatch(100, 0, -1, 2, 1)).toThrow();
    expect(() => bootstrapBatch(100, [], 2, 1)).toThrow();
  });
});