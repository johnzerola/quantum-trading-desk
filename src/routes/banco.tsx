import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Database, Play, RefreshCw, Server, Square, Upload } from 'lucide-react';
import { BankPaperOperations } from '@/components/BankPaperOperations';
import { RunnerMonthly } from '@/components/RunnerMonthly';
import { useAgentsCtx } from '@/components/AgentsProvider';
import { usePrefs } from '@/components/PrefsProvider';
import { Button } from '@/components/ui/button';
import { API_URL } from '@/lib/backend';
import { pendingOperations, type BankAccount, type BankOrder, type BankSyncPayload, type RunnerHealth } from '@/lib/bank-sync';

export const Route = createFileRoute('/banco')({
  head: () => ({ meta: [
    { title: 'Operações no banco — Trade Office' },
    { name: 'description', content: 'Opere com saldo virtual, sincronize seu backend e acompanhe o motor 24 horas, ordens e histórico.' },
    { property: 'og:title', content: 'Operações no banco — Trade Office' },
    { property: 'og:description', content: 'Saldo virtual, ordens e motor contínuo no seu backend.' },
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
async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({})) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Seu backend respondeu ${res.status} em ${path}`);
  return data;
}

function BankPage() {
  const { operations, agents, limits, strategyLibrary } = useAgentsCtx();
  const { symbol } = usePrefs();
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const orders = useQuery({ queryKey: ['bank-orders'], enabled: Boolean(API_URL), refetchInterval: 15_000, queryFn: () => getJson<BankOrder[]>('/orders') });
  const account = useQuery({ queryKey: ['bank-account'], enabled: Boolean(API_URL), refetchInterval: 15_000, queryFn: () => getJson<BankAccount>('/account') });
  const health = useQuery({ queryKey: ['runner-health'], enabled: Boolean(API_URL), refetchInterval: 10_000, queryFn: () => getJson<RunnerHealth>('/health') });
  const names = Object.fromEntries(agents.map(a => [a.id, a.name]));
  const paper = operations.filter(operation => operation.simulated);
  const pending = pendingOperations(operations, new Set((orders.data ?? []).map(o => o.id)));
  const payload = (): BankSyncPayload => ({ operations: paper, strategies: strategyLibrary.strategies, assignments: strategyLibrary.assignments, limits, symbol });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['bank-orders'] }); void qc.invalidateQueries({ queryKey: ['bank-account'] }); void qc.invalidateQueries({ queryKey: ['runner-health'] }); };
  const sync = async () => {
    setBusy('sync'); setError(''); setStatus('');
    try { await postJson('/paper/sync', payload()); setStatus(`${paper.length} operação(ões), estratégias e limites sincronizados. O envio é idempotente por ID.`); refresh(); }
    catch (reason) { setError(`Não gravou: ${reason instanceof Error ? reason.message : 'erro'}. Nada foi perdido; as operações continuam aqui.`); }
    finally { setBusy(''); }
  };
  const setAutomation = async (enabled: boolean) => {
    setBusy('automation'); setError(''); setStatus('');
    try {
      await postJson('/paper/sync', payload());
      await postJson('/paper/automation', { enabled, symbol });
      setStatus(enabled ? 'Motor 24 horas ligado com todos os agentes. Ele abre quem estava sem posição e continua com o site fechado.' : 'Novas entradas pausadas no servidor. Stops, metas e tempos das posições abertas continuam monitorados.');
      refresh();
    } catch (reason) { setError(`Não alterou o motor: ${reason instanceof Error ? reason.message : 'erro'}`); }
    finally { setBusy(''); }
  };
  const rows = orders.data ?? [];

  return <main className="mx-auto max-w-[1500px] space-y-6 p-4 pb-24 md:p-6">
    <header><h1 className="flex items-center gap-2 text-2xl font-bold md:text-3xl"><Database className="size-6 text-primary" />Banco & operações</h1>
      <p className="mt-1 max-w-3xl text-sm text-muted-foreground">Compre e venda com saldo virtual, veja cada ordem e sincronize com seu backend. Nada nesta tela envia dinheiro ou ordens reais a corretoras.</p></header>

    <BankPaperOperations />

    <section className="panel space-y-4 p-5" aria-label="Motor virtual 24 horas">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="flex items-center gap-2 text-lg font-semibold"><Server className="size-5 text-primary" />Motor 24 horas na sua VPS</h2><p className="mt-1 max-w-3xl text-xs text-muted-foreground">O navegador precisa ficar aberto, mas o serviço Docker não. Ele guarda o estado, retoma após reinício e mantém stops, metas e tempo mesmo com o site fechado.</p></div>{API_URL && <div className="flex flex-wrap gap-2"><Button disabled={Boolean(busy)} onClick={() => void setAutomation(true)}><Play />Ligar todos 24h</Button><Button variant="outline" disabled={Boolean(busy)} onClick={() => void setAutomation(false)}><Square />Pausar entradas</Button></div>}</div>
      {!API_URL ? <div className="space-y-3 rounded-2xl bg-secondary p-4 text-sm"><p className="font-semibold">Docker pronto; falta subir e conectar</p><ol className="list-decimal space-y-2 pl-5 text-xs text-muted-foreground"><li>Copie o projeto para uma VPS Linux com Docker.</li><li>Execute <code>docker compose -f docker-compose.paper.yml up -d --build</code>.</li><li>Exponha o serviço por HTTPS e defina <code>VITE_AGENTS_API_URL=https://paper.seu-dominio.com</code> no app.</li><li>Volte aqui, sincronize e clique em “Ligar todos 24h”.</li></ol><p className="text-xs text-muted-foreground">O guia completo está em <code>runner/README.md</code>. Sem o endereço configurado, somente o saldo deste navegador funciona.</p></div> : <>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-secondary p-4"><p className="text-xs text-muted-foreground">Estado do motor</p><p className={`mt-1 font-semibold ${health.data?.lastError ? 'text-destructive' : health.data?.automation ? 'text-bull' : ''}`}>{health.isError ? 'Indisponível' : health.data?.automation ? '● Ligado 24h' : '○ Pausado'}</p><p className="mt-1 text-xs text-muted-foreground">{health.data?.lastRunAt ? `Último ciclo ${new Date(health.data.lastRunAt).toLocaleString('pt-BR')}` : 'Aguardando ciclo'}</p></div>
          <div className="rounded-2xl bg-secondary p-4"><p className="text-xs text-muted-foreground">Patrimônio no servidor</p><p className="mt-1 text-xl font-semibold tabular">{account.data ? `${account.data.balance.toFixed(2)} ${account.data.currency ?? 'USDT'}` : account.isError ? 'Indisponível' : '…'}</p></div>
          <div className="rounded-2xl bg-secondary p-4"><p className="text-xs text-muted-foreground">Ordens no servidor</p><p className="mt-1 text-xl font-semibold tabular">{orders.isError ? 'Indisponível' : rows.length}</p></div>
          <div className="rounded-2xl bg-secondary p-4"><p className="text-xs text-muted-foreground">{pending.length} nova(s) · {paper.length} total(is) local(is)</p><div className="mt-2 flex flex-wrap gap-2"><Button size="sm" disabled={Boolean(busy)} onClick={() => void sync()}><Upload />{busy === 'sync' ? 'Gravando…' : 'Gravar no banco'}</Button><Button size="sm" variant="outline" onClick={refresh}><RefreshCw />Atualizar</Button></div></div>
        </div>
        {health.data?.lastError && <p role="alert" className="rounded-xl bg-secondary p-3 text-xs text-destructive">Último aviso do motor: {health.data.lastError}</p>}
      </>}
      {status && <p role="status" className="rounded-xl bg-secondary p-3 text-xs text-bull">{status}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {(orders.error || account.error || health.error) && <p role="alert" className="text-xs text-destructive">{(orders.error ?? account.error ?? health.error)?.message}</p>}
    </section>

    {API_URL && <RunnerMonthly orders={rows} account={account.data} updatedAt={account.dataUpdatedAt} />}
    {API_URL && <section className="panel space-y-3 p-5"><h2 className="text-lg font-semibold">Ordens e histórico do servidor</h2><p className="text-xs text-muted-foreground">Origem separada do saldo local. O serviço Docker grava tudo como virtual.</p><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs text-muted-foreground"><tr>{['Agente', 'Ativo', 'Lado', 'Estado', 'Entrada', 'Saída', 'Líquido', 'Aberta', 'Origem'].map(h => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
      <tbody>{rows.length ? rows.map(o => <tr key={o.id} className="border-t tabular"><td className="px-3 py-2">{names[o.agentId] ?? o.agentId}<p className="text-xs text-muted-foreground">{o.strategyName ?? ''}</p></td><td className="px-3 py-2">{o.symbol}</td><td className="px-3 py-2">{o.side}</td><td className="px-3 py-2">{o.status}</td><td className="px-3 py-2">{o.entry}</td><td className="px-3 py-2">{o.exit ?? '—'}</td><td className={`px-3 py-2 ${(o.netPnl ?? 0) >= 0 ? 'text-bull' : 'text-bear'}`}>{o.netPnl == null ? '—' : `${o.netPnl >= 0 ? '▲' : '▼'} ${o.netPnl.toFixed(2)}`}</td><td className="px-3 py-2">{new Date(o.openedAt).toLocaleString('pt-BR')}</td><td className="px-3 py-2">{o.simulated ? 'Virtual' : 'Real (seu backend)'}</td></tr>) : <tr><td colSpan={9} className="px-3 py-6 text-center text-muted-foreground">{orders.isLoading ? 'Carregando…' : 'Nenhuma ordem no servidor ainda.'}</td></tr>}</tbody></table></div></section>}
  </main>;
}
