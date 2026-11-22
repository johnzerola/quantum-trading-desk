import { describe, expect, it } from 'vitest';
import { marketForNetPct, simulateHistory } from '@/lib/historical-simulation';
import { DEFAULT_STRATEGY } from '@/lib/strategies';
import { DEFAULT_LIMITS, netPnlOf } from '@/lib/trading';
import type { Candle } from '@/lib/market';

const day = 86_400_000, start = Date.UTC(2025, 0, 1);
const candles: Candle[] = Array.from({ length: 100 }, (_, i) => ({ time: start / 1000 + i * 86400, open: 100, high: 101, low: 99, close: 100, volume: 10 }));
const config = { symbol: 'BTCUSDT', start, end: start + 99 * day, initial: 10_000, allocationPct: 10, limits: DEFAULT_LIMITS };

describe('estratégias personalizadas no histórico real', () => {
  it('abre no rompimento, atribui agente e executa stop líquido', () => {
    const data = candles.map((candle, i) => i === 25 ? { ...candle, open: 100, high: 121, low: 99, close: 120 } : i === 26 ? { ...candle, open: 110, high: 111, low: 80, close: 100 } : candle);
    const strategy = { ...DEFAULT_STRATEGY, kind: 'breakout' as const, breakoutEntry: 5, breakoutExit: 3, stopLossPct: 1, takeProfitPct: 20, maxMinutes: 1440 };
    const result = simulateHistory(data, { ...config, strategy, agentId: 'risk' });
    expect(result.trades.length).toBeGreaterThan(0);
    const trade = result.trades[0];
    expect(trade?.operation.agentId).toBe('risk');
    expect(trade?.operation.strategyId).toBe(strategy.id);
    expect(trade?.operation.exitReason).toBe('Stop de perda');
    expect(trade?.net).toBeLessThan(0);
  });

  it('respeita take-profit com custos e mantém saldos independentes', () => {
    const data = candles.map((candle, i) => i === 25 ? { ...candle, open: 100, high: 121, low: 99, close: 120 } : i === 26 ? { ...candle, open: 110, high: 140, low: 109, close: 120 } : candle);
    const long = { ...DEFAULT_STRATEGY, kind: 'breakout' as const, breakoutEntry: 5, breakoutExit: 3, stopLossPct: 5, takeProfitPct: 1, maxMinutes: 1440 };
    const result = simulateHistory(data, { ...config, strategy: long, agentId: 'ceo' });
    const trade = result.trades[0];
    expect(trade?.operation.exitReason).toBe('Meta de ganho');
    expect(trade?.net).toBeGreaterThan(0);
    expect(result.final).toBeCloseTo(10_000 + result.trades.reduce((sum, item) => sum + item.net, 0));
    const other = simulateHistory(data, { ...config, strategy: { ...long, kind: 'rsi' }, agentId: 'news' });
    expect(other.trades).toHaveLength(0);
    expect(other.final).toBe(10_000);
  });

  it('calcula o preço de mercado da meta líquida para LONG e SHORT', () => {
    const base = { id: 'x', agentId: 'a', symbol: 'BTCUSDT', status: 'open' as const, simulated: true, entry: 100, quantity: 1, feePct: 0.1, slippagePct: 0.05, feeIn: 0.1 };
    for (const side of ['LONG', 'SHORT'] as const) {
      const operation = { ...base, side };
      const market = marketForNetPct(operation, 2);
      expect(netPnlOf(operation, market)).toBeCloseTo(2);
    }
  });

  it('encerra na abertura seguinte quando o tempo máximo expira', () => {
    const data = candles.map((candle, i) => i === 25 ? { ...candle, open: 110, high: 110, low: 109, close: 109 } : candle);
    const strategy = { ...DEFAULT_STRATEGY, kind: 'breakout' as const, breakoutEntry: 5, breakoutExit: 3, stopLossPct: 10, takeProfitPct: 20, maxMinutes: 1 };
    const result = simulateHistory(data, { ...config, strategy });
    expect(result.trades[0]?.operation.exitReason).toBe('Tempo máximo');
    expect((result.trades[0]?.operation.closedAt ?? 0) - (result.trades[0]?.operation.openedAt ?? 0)).toBe(day);
  });
});
