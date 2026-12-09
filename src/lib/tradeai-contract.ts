/** Read-only translation: preserve USD, net costs and execution ownership. */
import type { Operation } from './agents';
type Position = { lot_id: string; asset: string; quantity: number; entry_price: number; cost: number; at: string; entry_fee_usd?: number; agent_id?: string; strategy?: string };
type Trade = { id: string; asset: string; quantity: number; entry_cost: number; exit_proceeds: number; pnl: number; entry_at: string; at: string; fees_usd?: number; agent_id?: string; strategy?: string };
export interface TradeAISnapshot { mode: string; cash: number; equity: number; positions: Position[]; trades: Trade[]; config: { enabled?: boolean }; last_cycle?: { at?: string }; quotes?: { observed_at: number }[] }
export function translateTradeAI(s: TradeAISnapshot) {
  if (s.mode !== 'PAPER_ONLY' || ![s.cash, s.equity].every(Number.isFinite)) throw Error('Invalid paper snapshot');
  const operations: Operation[] = [];
  for (const p of s.positions) {
    if (![p.quantity, p.entry_price, p.cost].every(Number.isFinite) || p.quantity <= 0 || p.entry_price <= 0) throw Error('Invalid position');
    operations.push({ id: 'tradeai:' + p.lot_id, symbol: p.asset, side: 'LONG', status: 'open', entry: p.entry_price,
      quantity: p.quantity, agentId: p.agent_id ?? 'tradeai-legacy', openedAt: Date.parse(p.at), simulated: true,
      executionOwner: 'backend', feeIn: p.entry_fee_usd ?? p.cost - p.entry_price * p.quantity,
      feePct: .1, slippagePct: .05, strategyName: p.strategy });
  }
  for (const t of s.trades) {
    if (![t.quantity, t.entry_cost, t.exit_proceeds, t.pnl].every(Number.isFinite) || t.quantity <= 0) throw Error('Invalid trade');
    // Effective prices embed the charged costs exactly, avoiding a second fee subtraction.
    operations.push({ id: 'tradeai:' + t.id, symbol: t.asset, side: 'LONG', status: 'closed',
      entry: t.entry_cost / t.quantity, exit: t.exit_proceeds / t.quantity, quantity: t.quantity,
      agentId: t.agent_id ?? 'tradeai-legacy', simulated: true, executionOwner: 'backend',
      openedAt: Date.parse(t.entry_at), closedAt: Date.parse(t.at), feeIn: 0, feeOut: 0, strategyName: t.strategy });
  }
  return { account: { balance: s.equity, cash: s.cash, currency: 'USD', realized: s.trades.reduce((sum, t) => sum + t.pnl, 0),
      historyScope: 'API may return a limited trade window; account balance is authoritative.' }, operations,
    health: { ok: true, mode: s.mode, readOnly: true, automation: s.config.enabled === true,
      lastRunAt: s.last_cycle?.at ? Date.parse(s.last_cycle.at) : null, lastError: null,
      symbol: 'MULTI/USD', agentIds: [...new Set(operations.map(o => o.agentId))],
      quoteAgesSeconds: (s.quotes ?? []).map(q => Math.max(0, Date.now()/1000-q.observed_at)) } };
}
