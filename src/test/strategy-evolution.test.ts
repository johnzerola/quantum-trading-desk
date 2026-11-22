import { describe, expect, it } from 'vitest';
import type { Operation } from '@/lib/agents';
import { DEFAULT_STRATEGY } from '@/lib/strategies';
import { isPoor, pickReplacement, statsFor } from '@/lib/strategy-evolution';
import { mergePlaybooks, PLAYBOOKS } from '@/lib/agent-playbooks';

const op = (i: number, strategyId: string, exit: number): Operation => ({ id: `o${i}`, agentId: 'tech', symbol: 'BTCUSDT', side: 'LONG', simulated: true, status: 'closed', entry: 100, exit, quantity: 1, openedAt: i, closedAt: i + 1, strategyId } as Operation);

describe('strategy evolution', () => {
  it('flags a strategy with 5 losing trades as poor', () => {
    const ops = [1, 2, 3, 4, 5].map(i => op(i, 'bad', 99));
    expect(isPoor(statsFor(ops, 'bad'))).toBe(true);
  });
  it('does not judge with fewer than 5 trades', () => {
    expect(isPoor(statsFor([1, 2, 3, 4].map(i => op(i, 'bad', 99)), 'bad'))).toBe(false);
  });
  it('prefers a proven profitable strategy over an untested one', () => {
    const good = { ...DEFAULT_STRATEGY, id: 'good' }, fresh = { ...DEFAULT_STRATEGY, id: 'fresh' };
    const ops = [...[1, 2, 3, 4, 5].map(i => op(i, 'bad', 99)), ...[6, 7, 8, 9, 10].map(i => op(i, 'good', 102))];
    expect(pickReplacement(ops, [{ ...DEFAULT_STRATEGY, id: 'bad' }, fresh, good], 'bad')?.id).toBe('good');
  });
  it('gives each of the 7 agents a different playbook', () => {
    const { assignments } = mergePlaybooks([DEFAULT_STRATEGY], {});
    expect(new Set(PLAYBOOKS.map(p => assignments[p.agentId])).size).toBe(7);
  });
});
