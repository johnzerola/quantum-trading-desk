import type { BankOrder } from './bank-sync';

export interface EquityPoint { t: number; balance: number }

/** Balance after each closed order (net P&L), starting from `start`, ordered by close time. */
export function equityCurve(orders: BankOrder[], start: number): EquityPoint[] {
  const closed = orders
    .filter(o => o.status === 'closed' && o.closedAt && typeof o.netPnl === 'number')
    .sort((a, b) => (a.closedAt ?? 0) - (b.closedAt ?? 0));
  let balance = start;
  const first = closed[0]?.openedAt ?? Date.now();
  const points: EquityPoint[] = [{ t: first, balance: start }];
  for (const o of closed) { balance += o.netPnl ?? 0; points.push({ t: o.closedAt ?? 0, balance }); }
  return points;
}
