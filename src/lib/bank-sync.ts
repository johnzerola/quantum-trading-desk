import type { Operation } from './agents';
import type { RiskLimits } from './trading';
import type { TradingStrategy } from './strategies';
import { netPnlOf } from './trading';

/** Contrato com o banco/backend do usuário (VITE_AGENTS_API_URL). Nunca envia ordens a corretoras. */
export interface BankOrder {
  id: string; agentId: string; symbol: string; side: 'LONG' | 'SHORT'; status: string;
  entry: number; exit?: number | null; quantity: number; netPnl?: number | null;
  openedAt: number; closedAt?: number | null; simulated: boolean;
  strategyName?: string; feeIn?: number; feeOut?: number; exitReason?: string;
}
export interface BankAccount { balance: number; currency?: string; cash?: number; realized?: number }
export interface RunnerHealth { ok: boolean; automation: boolean; lastRunAt: number | null; lastError: string | null; symbol: string; agentIds: string[] }
export interface BankSyncPayload {
  operations: Operation[];
  strategies: TradingStrategy[];
  assignments: Record<string, string>;
  limits: RiskLimits;
  symbol: string;
}

export function toBankOrder(o: Operation): BankOrder {
  return {
    id: o.id, agentId: o.agentId, symbol: o.symbol, side: o.side, status: o.status,
    entry: o.entry, exit: o.exit ?? null, quantity: o.quantity,
    netPnl: o.status === 'closed' ? netPnlOf(o) : null, openedAt: o.openedAt ?? 0,
    closedAt: o.closedAt ?? null, simulated: true,
    ...(o.strategyName ? { strategyName: o.strategyName } : {}),
    ...(o.feeIn !== undefined ? { feeIn: o.feeIn } : {}),
    ...(o.feeOut !== undefined ? { feeOut: o.feeOut } : {}),
    ...(o.exitReason ? { exitReason: o.exitReason } : {}),
  };
}

/** Only complete virtual operations not yet in the bank are sent, including their risk settings. */
export function pendingOperations(ops: Operation[], bankIds: Set<string>): Operation[] {
  return ops.filter(o => o.simulated && !bankIds.has(o.id));
}

export function pendingSync(ops: Operation[], bankIds: Set<string>): BankOrder[] {
  return pendingOperations(ops, bankIds).map(toBankOrder);
}
