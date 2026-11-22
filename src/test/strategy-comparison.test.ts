import { describe, expect, it } from 'vitest';
import { buildComparisonPairs, relativeGainPct, runStrategyComparison } from '@/lib/strategy-comparison';
import { DEFAULT_STRATEGY } from '@/lib/strategies';
import { DEFAULT_LIMITS } from '@/lib/trading';
import type { Candle } from '@/lib/market';

const day = 86_400_000;
const start = Date.UTC(2025, 0, 1);
const candles: Candle[] = Array.from({ length: 100 }, (_, index) => ({
  time: start / 1000 + index * 86400,
  open: index === 26 ? 110 : 100,
  high: index === 25 ? 121 : index === 26 ? 140 : 101,
  low: 99,
  close: index === 25 ? 120 : index === 26 ? 120 : 100,
  volume: 10,
}));
const settings = {
  symbol: 'BTCUSDT',
  start,
  end: start + 99 * day,
  initial: 10_000,
  allocationPct: 10,
  limits: DEFAULT_LIMITS,
};

describe('comparação de agentes por estratégia', () => {
  it('compara sete agentes às próprias táticas sem bloquear pelo cruzamento 7 × 7', () => {
    const agents = Array.from({ length: 7 }, (_, index) => ({ id: `agent-${index}`, name: `Agente ${index}` }));
    const strategies = agents.map((agent, index) => ({ ...DEFAULT_STRATEGY, id: `strategy-${index}`, name: `Tática ${index}` }));
    const pairs = buildComparisonPairs(
      agents,
      strategies,
      agents.map(agent => agent.id),
      strategies.map(strategy => strategy.id),
      true,
      agentId => strategies[Number(agentId.split('-')[1])] ?? DEFAULT_STRATEGY,
    );
    expect(pairs).toHaveLength(7);
    expect(pairs.map(pair => pair.agent.id)).toEqual(agents.map(agent => agent.id));
    expect(pairs.every((pair, index) => pair.strategy.id === strategies[index]?.id)).toBe(true);
  });

  it('calcula o ganho relativo ao saldo inicial, inclusive em perdas', () => {
    expect(relativeGainPct(11_000, 10_000)).toBeCloseTo(10);
    expect(relativeGainPct(9_000, 10_000)).toBeCloseTo(-10);
    expect(relativeGainPct(10_000, 10_000)).toBe(0);
  });

  it('mantém saldos independentes para cada combinação de agente e estratégia', () => {
    const breakout = {
      ...DEFAULT_STRATEGY,
      id: 'breakout-test',
      name: 'Rompimento teste',
      kind: 'breakout' as const,
      breakoutEntry: 5,
      breakoutExit: 3,
      stopLossPct: 5,
      takeProfitPct: 1,
      maxMinutes: 1440,
    };
    const rsi = { ...DEFAULT_STRATEGY, id: 'rsi-test', name: 'RSI teste', kind: 'rsi' as const };
    const runs = runStrategyComparison(candles, settings, [
      { agent: { id: 'exec', name: 'Executor' }, strategy: breakout },
      { agent: { id: 'news', name: 'Repórter' }, strategy: rsi },
    ]);

    expect(runs).toHaveLength(2);
    expect(runs[0]?.agentName).toBe('Executor');
    expect(runs[0]?.strategyName).toBe('Rompimento teste');
    expect(runs[0]?.result.trades.length).toBeGreaterThan(0);
    expect(runs[0]?.result.returnPct).toBe(relativeGainPct(runs[0]?.result.final ?? 0, 10_000));
    expect(runs[0]?.result.final).not.toBe(10_000);
    expect(runs[1]?.result.trades).toHaveLength(0);
    expect(runs[1]?.result.final).toBe(10_000);
    expect(runs[1]?.result.returnPct).toBe(0);
  });

  it('recusa saldo inicial inválido em vez de produzir ganho enganoso', () => {
    expect(() => relativeGainPct(10_000, 0)).toThrow('Saldo inicial e final');
  });
});
