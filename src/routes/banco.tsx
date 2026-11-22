import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Database, RefreshCw, Upload } from 'lucide-react';
import { useAgentsCtx } from '@/components/AgentsProvider';
import { Button } from '@/components/ui/button';
import { API_URL } from '@/lib/backend';
import { pendingSync, type BankOrder } from '@/lib/bank-sync';

export const Route = createFileRoute('/banco')({
  head: () => ({ meta: [
    { title: 'Operações no banco — Trade Office' },
    { name: 'description', content: 'Conecte o saldo virtual dos agentes ao seu banco e acompanhe ordens e histórico gravados.' },
    { property: 'og:title', content: 'Operações no banco — Trade Office' },
    { property: 'og:description', content: 'Ordens e histórico dos agentes sincronizados com seu backend.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: BankPage,
});

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`);
  if (!res.ok) throw new Error(`Seu backend respondeu ${res.status} em ${path}`);
  return res.json() as Promise<T>;
}

function BankPage() {
  const { operations, agents } = useAgentsCtx();
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const orders = useQuery({ queryKey: ['bank-orders'], enabled: Boolean(API_URL), refetchInterval: 15_000, queryFn: () => getJson<BankOrder[]>('/orders') });
  const account = useQuery({ queryKey: ['bank-account'], enabled: Boolean(API_URL), refetchInterval: 15_000, queryFn: () => getJson<{ balance: number; currency?: string }>('/account') });
  const names = Object.fromEntries(agents.map(a => [a.id, a.name]));
  const pending = pendingSync(operations, new Set((orders.data ?? []).map(o => o.id)));
  const sync = async () => {
    setStatus('Enviando…');
    try {
      const res = await fetch(`${API_URL}/paper/sync`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ operations: pending }) });
      if (!res.ok) throw new Error(`backend respondeu ${res.status}`);
      setStatus(`${pending.length} operação(ões) virtual(is) gravada(s) no banco.`); void qc.invalidateQueries({ queryKey: ['bank-orders'] });
    } catch (e) { setStatus(`Não gravou: ${e instanceof Error ? e.message : 'erro'}. Nada foi perdido; as operações continuam aqui.`); }
  };
  const rows = orders.data ?? [];
  return <main className="mx-auto max-w-[1500px] space-y-5 p-4 pb-24 md:p-6">
    <header><h1 className="flex items-center gap-2 text-2xl font-bold md:text-3xl"><Database className="size-6 text-primary" />Operações no banco</h1>
      <p className="mt-1 max-w-3xl text-sm text-muted-foreground">Grava o saldo virtual e as operações dos agentes no seu banco (seu backend) e mostra ordens e histórico de lá. Esta tela nunca envia ordens a corretoras; dinheiro real só se o seu backend fizer isso.</p></header>
    {!API_URL ? <section className="panel space-y-2 p-5 text-sm"><p className="font-semibold">Seu banco ainda não está conectado</p>
      <p className="text-muted-foreground">Defina o endereço do seu backend em <code>VITE_AGENTS_API_URL</code>. Ele precisa responder:</p>
      <ul className="list-disc pl-5 text-xs text-muted-foreground"><li><code>GET /account</code> → {'{ balance, currency }'}</li><li><code>GET /orders</code> → lista de ordens (id, agentId, symbol, side, status, entry, exit, quantity, netPnl, openedAt, closedAt, simulated)</li><li><code>POST /paper/sync</code> ← {'{ operations: [...] }'} com operações virtuais para gravar</li></ul>
      <p className="text-xs text-muted-foreground">Tabelas prontas em <code>docs/database-schema.sql</code> (paper_operations, risk_limits, trading_strategies). {pending.length} operação(ões) virtual(is) aguardando para gravar.</p></section>
    : <>
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="panel p-4"><p className="text-xs text-muted-foreground">Saldo no banco</p><p className="mt-1 text-xl font-semibold tabular">{account.data ? `${account.data.balance.toFixed(2)} ${account.data.currency ?? 'USDT'}` : account.isError ? 'Indisponível' : '…'}</p></div>
        <div className="panel p-4"><p className="text-xs text-muted-foreground">Ordens gravadas</p><p className="mt-1 text-xl font-semibold tabular">{orders.isError ? 'Indisponível' : rows.length}</p></div>
        <div className="panel flex flex-col gap-2 p-4"><p className="text-xs text-muted-foreground">{pending.length} virtuais para gravar</p><div className="flex gap-2"><Button disabled={!pending.length} onClick={() => void sync()}><Upload />Gravar no banco</Button><Button variant="outline" onClick={() => { void orders.refetch(); void account.refetch(); }}><RefreshCw />Atualizar</Button></div></div>
      </section>
      {(orders.error || account.error) && <p role="alert" className="text-sm text-destructive">{(orders.error ?? account.error)?.message}</p>}
      {status && <p role="status" className="text-sm text-muted-foreground">{status}</p>}
      <section className="panel overflow-x-auto p-0"><table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr>{['Agente', 'Ativo', 'Lado', 'Estado', 'Entrada', 'Saída', 'Líquido', 'Aberta', 'Origem'].map(h => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
        <tbody>{rows.length ? rows.map(o => <tr key={o.id} className="border-t tabular"><td className="px-3 py-2">{names[o.agentId] ?? o.agentId}</td><td className="px-3 py-2">{o.symbol}</td><td className="px-3 py-2">{o.side}</td><td className="px-3 py-2">{o.status}</td><td className="px-3 py-2">{o.entry}</td><td className="px-3 py-2">{o.exit ?? '—'}</td><td className={`px-3 py-2 ${(o.netPnl ?? 0) >= 0 ? 'text-bull' : 'text-bear'}`}>{o.netPnl == null ? '—' : `${o.netPnl >= 0 ? '▲' : '▼'} ${o.netPnl.toFixed(2)}`}</td><td className="px-3 py-2">{new Date(o.openedAt).toLocaleString('pt-BR')}</td><td className="px-3 py-2">{o.simulated ? 'Virtual' : 'Real (seu backend)'}</td></tr>) : <tr><td colSpan={9} className="px-3 py-6 text-center text-muted-foreground">{orders.isLoading ? 'Carregando…' : 'Nenhuma ordem no banco ainda.'}</td></tr>}</tbody></table></section>
    </>}
  </main>;
}
