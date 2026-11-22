import { monthlyRealized } from '@/lib/pair-horizon';
import type { BankAccount, BankOrder } from '@/lib/bank-sync';
import { mask, usePrefs } from './PrefsProvider';

const usd = (v: number) => `${v >= 0 ? '' : '−'}${Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;

/** Live (polled) monthly result of the 24h runner; refreshes with its queries, no page reload. */
export function RunnerMonthly({ orders, account, updatedAt }: { orders: BankOrder[]; account: BankAccount | undefined; updatedAt: number }) {
  const { hideValues } = usePrefs();
  const months = monthlyRealized(orders);
  return <div className="space-y-2 rounded-2xl bg-secondary p-4" aria-label="Saldo acumulado do motor por mês">
    <p className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold"><span>Saldo acumulado do motor 24h por mês</span><span className="text-xs font-normal text-muted-foreground">Saldo atual {account ? mask(hideValues, usd(account.balance)) : '…'} · atualizado {updatedAt ? new Date(updatedAt).toLocaleTimeString('pt-BR') : '—'} (a cada 15 s)</span></p>
    {months.length === 0 ? <p className="text-xs text-muted-foreground">O motor ainda não fechou operações.</p> : <ul className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">{months.map(m => <li key={m.month} className="rounded-xl bg-background p-2 text-xs"><p className="text-muted-foreground">{m.month} · {m.trades} trades</p><p className={`font-semibold tabular ${m.net >= 0 ? 'text-bull' : 'text-bear'}`}>{mask(hideValues, usd(m.net))}</p><p className="tabular">Acumulado {mask(hideValues, usd(m.accumulated))}</p></li>)}</ul>}
  </div>;
}
