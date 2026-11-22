import { useEffect, useState } from 'react';
import { z } from 'zod';
import { createStore } from '@/lib/persistence';
import { mergePlaybooks } from '@/lib/agent-playbooks';
import { DEFAULT_STRATEGY, StrategySchema, type TradingStrategy } from '@/lib/strategies';

export const STRATEGIES_STORE_KEY = 'trade-office:strategies:v1';
const Stored = z.object({ strategies: z.array(StrategySchema).min(1).max(100), assignments: z.record(z.string(), z.string()).default({}) });
type StoredStrategies = z.infer<typeof Stored>;
const store = createStore<StoredStrategies>(STRATEGIES_STORE_KEY);
const newId = () => typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `strategy-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** Versioned local library; assignments never enable automation by themselves. */
export function useStrategyLibrary() {
  const [strategies, setStrategies] = useState<TradingStrategy[]>([DEFAULT_STRATEGY]);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const parsed = Stored.safeParse(store.load());
    const merged = mergePlaybooks(parsed.success ? parsed.data.strategies : [DEFAULT_STRATEGY], parsed.success ? parsed.data.assignments : {});
    setStrategies(merged.strategies); setAssignments(merged.assignments);
    setHydrated(true);
  }, []);
  useEffect(() => { if (hydrated) store.save({ strategies, assignments }); }, [strategies, assignments, hydrated]);

  const upsert = (strategy: TradingStrategy) => {
    const valid = StrategySchema.parse(strategy);
    setStrategies(previous => previous.some(item => item.id === valid.id) ? previous.map(item => item.id === valid.id ? valid : item) : [...previous, valid]);
    return valid;
  };
  const create = (strategy: Omit<TradingStrategy, 'id'>) => upsert({ ...strategy, id: newId() });
  const duplicate = (id: string) => {
    const source = strategies.find(item => item.id === id);
    if (!source) return null;
    return create({ ...source, name: `${source.name} · cópia`.slice(0, 60), origin: 'manual' });
  };
  const remove = (id: string) => {
    if (id === DEFAULT_STRATEGY.id) return false;
    setStrategies(previous => previous.filter(item => item.id !== id));
    setAssignments(previous => Object.fromEntries(Object.entries(previous).map(([agent, strategy]) => [agent, strategy === id ? DEFAULT_STRATEGY.id : strategy])));
    return true;
  };
  const assign = (agentId: string, strategyId: string) => {
    if (!strategies.some(item => item.id === strategyId)) return;
    setAssignments(previous => ({ ...previous, [agentId]: strategyId }));
  };
  /** Used right after upsert (same tick), so it cannot rely on the stale strategies list. */
  const assignMany = (agentIds: string[], strategyId: string) => {
    setAssignments(previous => ({ ...previous, ...Object.fromEntries(agentIds.map(id => [id, strategyId])) }));
  };
  const strategyFor = (agentId: string) => strategies.find(item => item.id === assignments[agentId]) ?? strategies.find(item => item.id === DEFAULT_STRATEGY.id) ?? strategies[0] ?? DEFAULT_STRATEGY;
  return { strategies, assignments, hydrated, upsert, create, duplicate, remove, assign, assignMany, strategyFor };
}
