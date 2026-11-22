import { describe, expect, it } from 'vitest';
import type { Operation } from '@/lib/agents';
import { pendingOperations, pendingSync } from '@/lib/bank-sync';

const operation: Operation = {
  id: 'paper-1', agentId: 'quant', symbol: 'BTCUSDT', side: 'SHORT', status: 'open',
  entry: 70_000, entryMarket: 70_100, quantity: 0.01, feeIn: 0.7,
  simulated: true, openedAt: 1_700_000_000_000, stopLossPct: 1.5, takeProfitPct: 2,
  maxHoldMs: 3_600_000, strategyId: 'book-1', strategyName: 'Tática do livro',
};

describe('sincronização virtual com o banco', () => {
  it('envia somente operações ainda ausentes sem perder stop, meta, tempo e estratégia', () => {
    const pending = pendingOperations([operation], new Set());
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({ stopLossPct: 1.5, takeProfitPct: 2, maxHoldMs: 3_600_000, strategyName: 'Tática do livro', simulated: true });
    expect(pendingOperations([operation], new Set(['paper-1']))).toEqual([]);
  });

  it('mantém o histórico virtual e o líquido no contrato de ordem', () => {
    const [order] = pendingSync([operation], new Set());
    expect(order).toMatchObject({ id: 'paper-1', simulated: true, strategyName: 'Tática do livro', netPnl: null });
  });
});
