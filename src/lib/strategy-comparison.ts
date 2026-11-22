import type { Agent } from './agents';
import type { HistoricalResult, HistoricalSettings } from './historical-simulation';
import { simulateHistory } from './historical-simulation';
import type { Candle } from './market';
import type { TradingStrategy } from './strategies';

export type ComparisonSettings = Omit<HistoricalSettings, 'strategy' | 'agentId'>;

export interface ComparisonPair {
  agent: Pick<Agent, 'id' | 'name'>;
  strategy: TradingStrategy;
}

export interface StrategyComparisonRun {
  key: string;
  agentId: string;
  agentName: string;
  strategyId: string;
  strategyName: string;
  strategy: TradingStrategy;
  result: HistoricalResult;
}

/** Paired mode compares each selected agent only with its assigned strategy, not the full cross-product. */
export function buildComparisonPairs(
  agents: Pick<Agent, 'id' | 'name'>[],
  strategies: TradingStrategy[],
  agentIds: string[],
  strategyIds: string[],
  pairedOnly: boolean,
  strategyFor: (agentId: string) => TradingStrategy,
): ComparisonPair[] {
  const chosenAgents = agents.filter(agent => agentIds.includes(agent.id));
  const chosenStrategies = strategies.filter(strategy => strategyIds.includes(strategy.id));
  return pairedOnly
    ? chosenAgents.flatMap(agent => {
        const assigned = chosenStrategies.find(strategy => strategy.id === strategyFor(agent.id).id);
        return assigned ? [{ agent, strategy: assigned }] : [];
      })
    : chosenAgents.flatMap(agent => chosenStrategies.map(strategy => ({ agent, strategy })));
}

/** Gain always uses the same initial virtual balance, independently of position size. */
export function relativeGainPct(final: number, initial: number): number {
  if (!Number.isFinite(final) || !Number.isFinite(initial) || initial <= 0) {
    throw new Error('Saldo inicial e final devem ser valores válidos.');
  }
  return (final / initial - 1) * 100;
}

/** Every pair receives an independent paper balance and the same closed candles. */
export function runStrategyComparison(
  candles: Candle[],
  settings: ComparisonSettings,
  pairs: ComparisonPair[],
): StrategyComparisonRun[] {
  if (!pairs.length) throw new Error('Selecione ao menos um agente e uma estratégia.');

  return pairs.map(({ agent, strategy }) => {
    const result = simulateHistory(candles, {
      ...settings,
      strategy,
      agentId: agent.id,
    });
    return {
      key: `${agent.id}:${strategy.id}`,
      agentId: agent.id,
      agentName: agent.name,
      strategyId: strategy.id,
      strategyName: strategy.name,
      strategy,
      result: {
        ...result,
        returnPct: relativeGainPct(result.final, settings.initial),
      },
    };
  });
}
