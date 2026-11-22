import type { Operation } from './agents';
import { netPnlOf } from './trading';

/** Contrato com o banco/backend do usuário (VITE_AGENTS_API_URL). Nunca envia ordens a corretoras. */
export interface BankOrder { id: string; agentId: string; symbol: string; side: 'LONG' | 'SHORT'; status: string; entry: number; exit?: number | null; quantity: number; netPnl?: number | null; openedAt: number; closedAt?: number | null; simulated: boolean }

export function toBankOrder(o: Operation): BankOrder {
  return { id: o.id, agentId: o.agentId, symbol: o.symbol, side: o.side, status: o.status, entry: o.entry, exit: o.exit ?? null, quantity: o.quantity, netPnl: o.status === 'closed' ? netPnlOf(o) : null, openedAt: o.openedAt ?? 0, closedAt: o.closedAt ?? null, simulated: true };
}

/** Only virtual operations not yet in the bank are sent. */
export function pendingSync(ops: Operation[], bankIds: Set<string>): BankOrder[] {
  return ops.filter(o => o.simulated && !bankIds.has(o.id)).map(toBankOrder);
}
