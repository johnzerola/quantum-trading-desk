import { describe, expect, it } from 'vitest';
import { createStrategyEvaluator, DEFAULT_STRATEGY, evaluateLatestStrategy, StrategySchema, strategyFromAi, type AiStrategy } from '@/lib/strategies';
import type { Candle } from '@/lib/market';
import { backtestBreakout, backtestRsi, rsiSeries } from '@/lib/backtest';

const mk = (closes: number[]): Candle[] => closes.map((close, i) => ({ time: i, open: close, high: close, low: close, close, volume: 1 }));

describe('estratégias extras preservadas', () => {
  it('RSI is 100 when price only rises', () => expect(rsiSeries([1, 2, 3, 4, 5, 6], 3)[5]).toBe(100));
  it('RSI is 0 when price only falls', () => expect(rsiSeries([6, 5, 4, 3, 2, 1], 3)[5]).toBe(0));
  it('breakout buys a rally and profits', () => {
    const result = backtestBreakout(mk([...Array(25).fill(100), 101, 105, 110, 120, 130]), 20, 0);
    expect(result.trades).toBe(1); expect(result.returnPct).toBeGreaterThan(20);
  });
  it('RSI strategy rejects inverted levels', () => expect(() => backtestRsi(mk(Array(40).fill(1)), 14, 60, 40)).toThrow());
  it('flat market makes no trades', () => expect(backtestBreakout(mk(Array(40).fill(100)), 20, 0).trades).toBe(0));
});

const candle = (time: number, close: number, high = close + 1, low = close - 1): Candle => ({ time, open: close, high, low, close, volume: 1 });

describe('regras reutilizáveis de estratégia', () => {
  it('exige média rápida menor que a lenta', () => {
    expect(StrategySchema.safeParse({ ...DEFAULT_STRATEGY, fast: 20, slow: 5 }).success).toBe(false);
    expect(StrategySchema.safeParse({ ...DEFAULT_STRATEGY, stopLossPct: 0 }).success).toBe(false);
    expect(StrategySchema.safeParse({ ...DEFAULT_STRATEGY, maxMinutes: 1441 }).success).toBe(false);
  });

  it('usa somente o cruzamento fechado e não repete entrada na tendência', () => {
    const closes = [10, 10, 10, 10, 9, 8, 9, 10, 11];
    const strategy = { ...DEFAULT_STRATEGY, fast: 2, slow: 3 };
    const evaluate = createStrategyEvaluator(closes.map((close, i) => candle(i + 1, close)), strategy);
    expect(evaluate(5).entry).toBe(false);
    expect(evaluate(6).entry).toBe(false);
    expect(evaluate(7).entry).toBe(true);
    expect(evaluate(8).entry).toBe(false);
  });

  it('inverte entrada e saída para SHORT sem reutilizar regras de LONG', () => {
    const strategy = { ...DEFAULT_STRATEGY, kind: 'rsi' as const, side: 'SHORT' as const, rsiPeriod: 2, rsiEntry: 30, rsiExit: 70 };
    const candles = [10, 11, 12, 13, 12, 11, 10].map((close, i) => candle(i + 1, close));
    const decisions = [1, 2, 3, 4, 5, 6].map(i => createStrategyEvaluator(candles, strategy)(i));
    expect(decisions.some(decision => decision.entry)).toBe(true);
    expect(decisions.at(-1)?.exit).toBe(true);
  });

  it('descarta candle aberto ou histórico antigo no executor', () => {
    const now = 600_000;
    const candles = Array.from({ length: 25 }, (_, i) => candle(now / 1000 - (25 - i) * 60, 100 + i));
    expect(evaluateLatestStrategy([...candles, candle(now / 1000, 999)], DEFAULT_STRATEGY, now)).not.toBeNull();
    expect(evaluateLatestStrategy(candles, DEFAULT_STRATEGY, now + 200_000)).toBeNull();
  });

  it('converte IA em estratégia virtual sem descartar validação', () => {
    const { id: _id, origin: _origin, ...fields } = DEFAULT_STRATEGY;
    const draft: AiStrategy = { ...fields, name: 'Estratégia IA', rationale: 'Contexto validado.', evidence: ['RSI'] };
    expect(strategyFromAi(draft, 'generated')).toMatchObject({ id: 'generated', origin: 'ai', stopLossPct: 0.5, takeProfitPct: 1, maxMinutes: 5 });
  });
});
