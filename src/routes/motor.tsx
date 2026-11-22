import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Activity, Server } from 'lucide-react';
import { useAgentsCtx } from '@/components/AgentsProvider';
import { mask, usePrefs } from '@/components/PrefsProvider';
import { RunnerMonthly } from '@/components/RunnerMonthly';
import { OpenPositionCharts } from '@/components/OpenPositionCharts';
import { useMarks } from '@/hooks/use-marks';
import { API_URL } from '@/lib/backend';
import { toBankOrder, type BankAccount, type BankOrder } from '@/lib/bank-sync';
import { paperAccount, PAPER_START_USD } from '@/lib/trading';
import { equityCurve } from '@/lib/equity-curve';
import type { Operation } from '@/lib/agents';

export const Route = createFileRoute('/motor')({
  head: () => ({ meta: [
    { title: 'Painel do motor ao vivo — Trade Office' },
    { name: 'description', content: 'Saldo, curva de patrimônio e posições abertas do motor de operações virtuais, ao vivo.' },
    { property: 'og:title', content: 'Painel do motor ao vivo — Trade Office' },
    { property: 'og:description', content: 'Acompanhe saldo e gráfico do motor virtual em tempo real.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: MotorPage,
});

const usd = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;

function EquityChart({ points, current }: { points: { t: number; balance: number }[]; current: number }) {
  const all = [...points, { t: Date.now(), balance: current }];
  const vals = all.map(p => p.balance);
  const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const w = 800, h = 220;
  const d = all.map((p, i) => `${i ? 'L' : 'M'}${(i / Math.max(1, all.length - 1)) * w},${h - ((p.balance - min) / span) * (h - 20) - 10}`).join(' ');
  const up = current >= (points[0]?.balance ?? current);
  return <svg viewBox={`0 0 ${w} ${h}`} className="h-56 w-full" role="img" aria-label="Curva de patrimônio do motor">
    <path d={d} fill="none" strokeWidth={2.5} className={up ? 'stroke-bull' : 'stroke-bear'} />
  </svg>;
}

function MotorPage() {
  const { operations, agents } = useAgentsCtx();
  const { hideValues } = usePrefs();
  const { marks, updatedAt } = useMarks(true);
  const remote = Boolean(API_URL);
  const ordersQ = useQuery({ queryKey: ['bank-orders'], enabled: remote, refetchInterval: 15_000, queryFn: async () => (await (await fetch(`${API_URL}/orders`)).json()) as BankOrder[] });
  const accountQ = useQuery({ queryKey: ['bank-account'], enabled: remote, refetchInterval: 15_000, queryFn: async () => (await (await fetch(`${API_URL}/account`)).json()) as BankAccount });

  const paper = useMemo(() => operations.filter(o => o.simulated), [operations]);
  const local = useMemo(() => paperAccount(paper, marks), [paper, marks]);
  const orders: BankOrder[] = remote ? ordersQ.data ?? [] : paper.map(toBankOrder);
  const balance = remote ? accountQ.data?.balance ?? PAPER_START_USD : local.equity;
  const curve = equityCurve(orders, PAPER_START_USD);
  const openPositions: Operation[] = remote
    ? orders.filter(o => o.status === 'open').map(o => ({ ...o, simulated: true, exit: undefined } as unknown as Operation))
    : paper.filter(o => o.status === 'open');
  const names = Object.fromEntries(agents.map(a => [a.id, a.name]));

  return <main className="mx-auto max-w-7xl space-y-5 p-4 md:p-6">
    <header>
      <h1 className="flex items-center gap-2 text-2xl font-bold md:text-3xl"><Activity className="size-6 text-primary" />Painel do motor ao vivo</h1>
      <p className={`mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs ${remote ? 'bg-primary/15 text-primary' : 'bg-secondary text-muted-foreground'}`}><Server className="size-3.5" />
        {remote ? 'Fonte: motor 24h na sua VPS (atualiza a cada 15 s)' : 'Fonte: motor local deste navegador — preços reais da Binance, operações simuladas. Quando a VPS estiver no ar, este painel passa a ler o motor 24h.'}</p>
    </header>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {([['Saldo atual', balance], ['Resultado realizado', remote ? accountQ.data?.realized ?? 0 : local.realized], ['Em aberto', remote ? 0 : local.unrealized], ['Posições abertas', openPositions.length]] as const).map(([l, v]) =>
        <div key={l} className="panel p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 text-xl font-semibold tabular">{l === 'Posições abertas' ? v : mask(hideValues, usd(Number(v)))}</p></div>)}
    </div>
    <section className="panel p-5">
      <p className="flex justify-between text-sm font-semibold"><span>Curva de patrimônio</span><span className="text-xs font-normal text-muted-foreground">{curve.length - 1} operação(ões) fechada(s) · preço {updatedAt ? new Date(updatedAt).toLocaleTimeString('pt-BR') : '—'}</span></p>
      <EquityChart points={curve} current={balance} />
    </section>
    <RunnerMonthly orders={orders} account={{ balance }} updatedAt={remote ? accountQ.dataUpdatedAt : updatedAt ?? 0} />
    <section className="panel p-5"><h2 className="mb-3 text-lg font-semibold">Posições abertas com stop e meta</h2>
      {openPositions.length ? <OpenPositionCharts positions={openPositions} marks={marks} names={names} /> : <p className="text-sm text-muted-foreground">Nenhuma posição aberta agora. Abra pelo Banco ou com “Operar todos agora”.</p>}
    </section>
  </main>;
}
