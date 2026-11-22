import { describe, expect, it } from 'vitest';
import { fitStyle, monthlyBalances, monthlyRealized } from '@/lib/pair-horizon';
import { DEFAULT_STRATEGY } from '@/lib/strategies';

describe('pair-horizon', () => {
  it('day trade limita stop a 2%, meta a 4% e tempo a 480 min', () => {
    const s = fitStyle({ ...DEFAULT_STRATEGY, stopLossPct: 5, takeProfitPct: 10, maxMinutes: 1440 }, 'day');
    expect([s.stopLossPct, s.takeProfitPct, s.maxMinutes]).toEqual([2, 4, 480]);
  });
  it('swing trade usa 1440 min e stop mínimo 1,5%', () => {
    const s = fitStyle({ ...DEFAULT_STRATEGY, stopLossPct: 0.5, takeProfitPct: 1, maxMinutes: 5 }, 'swing');
    expect([s.stopLossPct, s.takeProfitPct, s.maxMinutes]).toEqual([1.5, 3, 1440]);
  });
  it('saldo mensal usa o último valor do mês', () => {
    const jan = Date.UTC(2026, 0, 10) / 1000, jan2 = Date.UTC(2026, 0, 30) / 1000, feb = Date.UTC(2026, 1, 5) / 1000;
    const rows = monthlyBalances([{ time: jan, equity: 1050 }, { time: jan2, equity: 1100 }, { time: feb, equity: 990 }], 1000);
    expect(rows.map(r => [r.month, r.balance])).toEqual([['2026-01', 1100], ['2026-02', 990]]);
    expect(rows[0]?.changePct).toBeCloseTo(10);
  });
  it('realizado do motor acumula por mês e ignora abertas', () => {
    const base = { agentId: 'a', symbol: 'BTCUSDT', side: 'LONG' as const, status: 'closed', entry: 1, quantity: 1, openedAt: 0, simulated: true };
    const rows = monthlyRealized([
      { ...base, id: '1', netPnl: 20, closedAt: Date.UTC(2026, 2, 1) },
      { ...base, id: '2', netPnl: -5, closedAt: Date.UTC(2026, 3, 1) },
      { ...base, id: '3', status: 'open', netPnl: null, closedAt: null },
    ]);
    expect(rows.map(r => r.accumulated)).toEqual([20, 15]);
  });
});
