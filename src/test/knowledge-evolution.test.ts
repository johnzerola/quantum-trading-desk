import { describe, expect, it } from 'vitest';
import type { Operation } from '@/lib/agents';
import { DEFAULT_STRATEGY } from '@/lib/strategies';
import { evolveTeam, refineStrategy } from '@/lib/strategy-evolution';
import { BASE_CORPUS, lessonsFrom, searchKnowledge } from '@/lib/knowledge-rag';

const op = (i: number, agentId: string, strategyId: string, exit: number): Operation => ({ id: `o${agentId}${i}`, agentId, symbol: 'BTCUSDT', side: 'LONG', simulated: true, status: 'closed', entry: 100, exit, quantity: 1, openedAt: i, closedAt: i + 1, strategyId } as Operation);

describe('team evolution', () => {
  it('a losing agent adopts the teammate strategy that is proven profitable', () => {
    const ops = [...[1, 2, 3, 4, 5].map(i => op(i, 'risk', 'bad', 99)), ...[1, 2, 3, 4, 5].map(i => op(i, 'quant', 'good', 103))];
    const lib = [{ ...DEFAULT_STRATEGY, id: 'bad' }, { ...DEFAULT_STRATEGY, id: 'good' }];
    const r = evolveTeam(ops, lib, { risk: 'bad', quant: 'good' }, ['risk', 'quant'], 1);
    expect(r.assignments['risk']).toBe('good');
    expect(r.assignments['quant']).toBe('good');
  });
  it('with nothing proven, creates a refined generation with take-profit at least 1.5x stop', () => {
    const ops = [1, 2, 3, 4, 5].map(i => op(i, 'risk', 'bad', 99));
    const r = evolveTeam(ops, [{ ...DEFAULT_STRATEGY, id: 'bad' }], { risk: 'bad' }, ['risk'], 1);
    const s = r.library.find(x => x.id === r.assignments['risk'])!;
    expect(s.id).toBe('bad-g1');
    expect(s.takeProfitPct).toBeGreaterThanOrEqual(s.stopLossPct * 1.5);
    expect(r.events[0]?.refined).toBe(true);
  });
  it('refine tightens the stop by 15%', () => {
    expect(refineStrategy({ ...DEFAULT_STRATEGY, stopLossPct: 1 }, 2).stopLossPct).toBe(0.85);
  });
});

describe('knowledge RAG', () => {
  it('finds the funding document for a funding query', () => {
    expect(searchKnowledge(BASE_CORPUS, 'funding alavancagem')[0]?.id).toBe('c-funding');
  });
  it('turns a closed losing trade into an error lesson', () => {
    expect(lessonsFrom([op(1, 'risk', 'bad', 99)])[0]?.title.startsWith('Erro')).toBe(true);
  });
});
