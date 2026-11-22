import { describe, expect, it } from 'vitest';
import { researchStrategies } from '@/lib/strategy-lab';
import type { Candle } from '@/lib/market';

const make = (count: number, offset = 0): Candle[] => Array.from({ length: count }, (_, i) => {
  const close = 100 + Math.sin((i + offset) / 7) * 12 + Math.sin((i + offset) / 29) * 8;
  return { time: i + 1, open: close - 0.2, high: close + 1, low: close - 1, close, volume: 100 + i % 20 };
});

describe('laboratório de estratégias', () => {
  it('seleciona parâmetros sem usar o bloco de validação', () => {
    const training = make(350);
    const a = researchStrategies([...training, ...make(150, 0).map((c, i) => ({ ...c, time: 351 + i }))], 0, 0);
    const b = researchStrategies([...training, ...make(150, 900).map((c, i) => ({ ...c, time: 351 + i }))], 0, 0);
    expect(a.map(r => r.candidate.id)).toEqual(b.map(r => r.candidate.id));
  });

  it('reporta treino, holdout, custos e não aprova amostra insuficiente', () => {
    const flat = make(500).map((c, i) => ({ ...c, open: 100, high: 100, low: 100, close: 100, time: i + 1 }));
    const results = researchStrategies(flat, 0.1, 0.05);
    expect(results).toHaveLength(3);
    expect(results.every(r => r.validation === 'insufficient' && !r.paperEligible)).toBe(true);
    expect(results.every(r => r.training.returnPct === 0 && r.holdout.returnPct === 0)).toBe(true);
  });

  it('recusa histórico curto ou fora de ordem', () => {
    expect(() => researchStrategies(make(100))).toThrow('240');
    const candles = make(300);
    candles[200] = { ...candles[200]!, time: 1 };
    expect(() => researchStrategies(candles)).toThrow('ordem');
  });
});
