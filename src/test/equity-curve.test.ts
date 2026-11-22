import { describe, expect, it } from 'vitest';
import { equityCurve } from '@/lib/equity-curve';
import type { BankOrder } from '@/lib/bank-sync';

const o = (id: string, closedAt: number, netPnl: number): BankOrder => ({ id, agentId: 'a', symbol: 'BTCUSDT', side: 'LONG', status: 'closed', entry: 100, exit: 120, quantity: 1, netPnl, openedAt: closedAt - 10, closedAt, simulated: true });

describe('equityCurve', () => {
  it('acumula P&L líquido em ordem de fechamento', () => {
    const pts = equityCurve([o('b', 20, -5), o('a', 10, 20)], 10_000);
    expect(pts.map(p => p.balance)).toEqual([10_000, 10_020, 10_015]);
  });
  it('ignora posições abertas', () => {
    expect(equityCurve([{ ...o('x', 5, 50), status: 'open', closedAt: null, netPnl: null }], 100)).toHaveLength(1);
  });
});
