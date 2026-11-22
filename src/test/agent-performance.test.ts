import { describe, expect, it } from 'vitest';
import type { Operation } from '@/lib/agents';
import { DEFAULT_STRATEGY } from '@/lib/strategies';
import { agentPerformance } from '@/lib/agent-performance';
import { evolveTeam } from '@/lib/strategy-evolution';

const op = (i: number, agentId: string, strategyId: string, exit: number | undefined): Operation => ({ id: `${agentId}${strategyId}${i}`, agentId, symbol: 'BTCUSDT', side: 'LONG', simulated: true, status: exit === undefined ? 'open' : 'closed', entry: 100, exit, quantity: 1, openedAt: i, closedAt: exit === undefined ? undefined : i + 1, strategyId } as Operation);

describe('agent live performance', () => {
  it('counts wins, losses and ROI on capital used', () => {
    const [p] = agentPerformance([op(1, 'exec', 's', 120), op(2, 'exec', 's', 90)], {}, ['exec']);
    expect(p?.wins).toBe(1);
    expect(p?.losses).toBe(1);
    expect(p?.realized).toBe(10);
    expect(p?.roiPct).toBe(5);
  });
  it('values an open position at the live price', () => {
    const [p] = agentPerformance([op(1, 'exec', 's', undefined)], { BTCUSDT: 110 }, ['exec']);
    expect(p?.unrealized).toBe(10);
    expect(p?.trades).toBe(0);
  });
});

describe('strategy switch after 5 bad operations', () => {
  it('adopts the most profitable proven strategy of the team', () => {
    const ops = [
      ...[1, 2, 3, 4, 5].map(i => op(i, 'risk', 'bad', 98)),
      ...[1, 2, 3, 4, 5].map(i => op(i, 'quant', 'good', 102)),
      ...[1, 2, 3, 4, 5].map(i => op(i, 'tech', 'best', 105)),
    ];
    const lib = ['bad', 'good', 'best'].map(id => ({ ...DEFAULT_STRATEGY, id }));
    const r = evolveTeam(ops, lib, { risk: 'bad', quant: 'good', tech: 'best' }, ['risk'], 1);
    expect(r.assignments['risk']).toBe('best');
  });
  it('keeps the strategy with only 4 bad operations', () => {
    const ops = [1, 2, 3, 4].map(i => op(i, 'risk', 'bad', 98));
    const r = evolveTeam(ops, [{ ...DEFAULT_STRATEGY, id: 'bad' }], { risk: 'bad' }, ['risk'], 1);
    expect(r.assignments['risk']).toBe('bad');
  });
});
