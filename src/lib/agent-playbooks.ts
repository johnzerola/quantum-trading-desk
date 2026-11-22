import { DEFAULT_STRATEGY, type TradingStrategy } from './strategies';

const base = { ...DEFAULT_STRATEGY, origin: 'manual' as const, notional: 100 };
/** Uma estratégia inicial diferente por agente, inspirada na base de conhecimento (trading-knowledge.ts). */
export const PLAYBOOKS: Array<{ agentId: string; source: string; strategy: TradingStrategy }> = [
  { agentId: 'ceo', source: 'elder', strategy: { ...base, id: 'playbook-ceo', name: 'Elder · médias 5/20', kind: 'sma', fast: 5, slow: 20, stopLossPct: 0.4, takeProfitPct: 0.8, maxMinutes: 20 } },
  { agentId: 'news', source: 'connors', strategy: { ...base, id: 'playbook-news', name: 'Connors · RSI 2', kind: 'rsi', rsiPeriod: 2, rsiEntry: 10, rsiExit: 70, stopLossPct: 0.5, takeProfitPct: 0.6, maxMinutes: 10 } },
  { agentId: 'web', source: 'chan', strategy: { ...base, id: 'playbook-web', name: 'Chan · RSI 14 reversão', kind: 'rsi', rsiPeriod: 14, rsiEntry: 30, rsiExit: 55, stopLossPct: 0.6, takeProfitPct: 0.9, maxMinutes: 30 } },
  { agentId: 'tech', source: 'murphy', strategy: { ...base, id: 'playbook-tech', name: 'Murphy · médias 10/30', kind: 'sma', fast: 10, slow: 30, stopLossPct: 0.5, takeProfitPct: 1, maxMinutes: 45 } },
  { agentId: 'quant', source: 'turtle', strategy: { ...base, id: 'playbook-quant', name: 'Turtle · rompimento 20/10', kind: 'breakout', breakoutEntry: 20, breakoutExit: 10, stopLossPct: 0.7, takeProfitPct: 1.4, maxMinutes: 60 } },
  { agentId: 'risk', source: 'schwager', strategy: { ...base, id: 'playbook-risk', name: 'Schwager · stop curto 3/12', kind: 'sma', fast: 3, slow: 12, stopLossPct: 0.3, takeProfitPct: 0.9, maxMinutes: 15 } },
  { agentId: 'exec', source: 'turtle', strategy: { ...base, id: 'playbook-exec', name: 'Turtle curto · SHORT 10/5', kind: 'breakout', side: 'SHORT', breakoutEntry: 10, breakoutExit: 5, stopLossPct: 0.5, takeProfitPct: 1, maxMinutes: 30 } },
];

/** Adds missing playbooks and assigns them only to agents still on the default strategy. */
export function mergePlaybooks(strategies: TradingStrategy[], assignments: Record<string, string>) {
  const ids = new Set(strategies.map(s => s.id));
  const merged = [...strategies, ...PLAYBOOKS.filter(p => !ids.has(p.strategy.id)).map(p => p.strategy)];
  const next = { ...assignments };
  for (const p of PLAYBOOKS) if (!next[p.agentId] || next[p.agentId] === DEFAULT_STRATEGY.id) next[p.agentId] = p.strategy.id;
  return { strategies: merged, assignments: next };
}
