import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { Play, RefreshCw, Trophy } from 'lucide-react';
import { useAgentsCtx } from '@/components/AgentsProvider';
import { mask, usePrefs } from '@/components/PrefsProvider';
import { Button } from '@/components/ui/button';
import { useMarks } from '@/hooks/use-marks';
import { agentPerformance } from '@/lib/agent-performance';
import { CONTINUOUS_REENTRY_MS } from '@/lib/paper-bot';
import { EVOLUTION } from '@/lib/strategy-evolution';

export const Route = createFileRoute('/desempenho')({
  head: () => ({ meta: [
    { title: 'Desempenho dos agentes ao vivo — Trade Office' },
    { name: 'description', content: 'Acertos, perdas, ROI e trocas de estratégia de cada agente, atualizando ao vivo sem recarregar.' },
    { property: 'og:title', content: 'Desempenho dos agentes ao vivo — Trade Office' },
    { property: 'og:description', content: 'Placar ao vivo de cada agente de trade virtual: acertos, perdas e ROI.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: DesempenhoPage,
});

const usd = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;
const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const tone = (v: number) => v > 0 ? 'text-bull' : v < 0 ? 'text-bear' : 'text-muted-foreground';
const time = (t: number) => new Date(t).toLocaleTimeString('pt-BR');

function DesempenhoPage() {
  const { operations, agents, bot, strategyLibrary } = useAgentsCtx();
  const { hideValues } = usePrefs();
  const { marks } = useMarks(true);
  const [now, setNow] = useState(() => Date.now());
  const [starting, setStarting] = useState(false);
  const [startMsg, setStartMsg] = useState('');
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const ids = agents.map(a => a.id);
  const rows = useMemo(() => agentPerformance(operations, marks, ids).sort((a, b) => b.realized - a.realized), [operations, marks, ids.join()]);
  const names = Object.fromEntries(agents.map(a => [a.id, `${a.emoji} ${a.name}`]));
  const total = rows.reduce((s, r) => ({ trades: s.trades + r.trades, wins: s.wins + r.wins, realized: s.realized + r.realized, invested: s.invested + r.invested, unrealized: s.unrealized + r.unrealized }), { trades: 0, wins: 0, realized: 0, invested: 0, unrealized: 0 });
  const enabledCount = ids.filter(id => bot.isEnabled(id)).length;

  const startAll = async () => {
    setStarting(true);
    const r = await bot.enterAllNow(ids);
    setStartMsg(`${r.opened} entrada(s) aberta(s) · ${r.alreadyOpen} já posicionada(s) · ${r.failed} aguardando preço, saldo ou risco.`);
    setStarting(false);
  };

  return <main className="mx-auto max-w-7xl space-y-5 p-4 md:p-6">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold md:text-3xl"><Trophy className="size-6 text-primary" />Desempenho dos agentes ao vivo</h1>
        <p className="mt-1 text-sm text-muted-foreground">Atualiza sozinho a cada segundo. Operações SIMULADAS com preços reais da Binance, já com taxas e slippage.</p>
      </div>
      <Button onClick={startAll} disabled={starting}><Play className="size-4" />{starting ? 'Abrindo…' : `Operar todos (${enabledCount}/${ids.length} ligados)`}</Button>
    </header>
    {startMsg && <p className="text-sm text-muted-foreground">{startMsg}</p>}

    <section className="panel flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm">
      <span className="flex items-center gap-2"><RefreshCw className={`size-4 ${enabledCount ? 'animate-spin text-primary [animation-duration:3s]' : 'text-muted-foreground'}`} />
        {enabledCount ? `Modo contínuo: ${enabledCount} agente(s) ligado(s)` : 'Nenhum agente ligado'}</span>
      <span className="text-muted-foreground">Último ciclo de análise: {bot.lastCycleAt ? `${Math.round((now - bot.lastCycleAt) / 1000)} s atrás` : '—'}</span>
      <span className="text-muted-foreground">Após cada saída, reentra em ~{CONTINUOUS_REENTRY_MS / 60_000} min · troca de estratégia após {EVOLUTION.minTrades} operações ruins</span>
    </section>

    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {([['Operações fechadas', String(total.trades)], ['Acertos / perdas', `${total.wins} / ${total.trades - total.wins}`], ['Resultado realizado', mask(hideValues, usd(total.realized))], ['ROI da equipe', pct(total.invested ? total.realized / total.invested * 100 : 0)]] as const).map(([l, v]) =>
        <div key={l} className="panel p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 text-xl font-semibold tabular">{v}</p></div>)}
    </div>

    <section className="panel overflow-x-auto p-0">
      <table className="w-full min-w-[860px] text-sm">
        <thead className="text-left text-xs text-muted-foreground"><tr className="border-b border-border">
          {['#', 'Agente', 'Estratégia atual', 'Ops', 'Acertos', 'Perdas', 'Taxa', 'Realizado', 'ROI', 'Agora'].map(h => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}
        </tr></thead>
        <tbody>{rows.map((r, i) => {
          const on = bot.isEnabled(r.agentId);
          const wait = r.lastClosedAt && !r.open && on ? Math.max(0, Math.ceil((r.lastClosedAt + CONTINUOUS_REENTRY_MS - now) / 1000)) : 0;
          return <tr key={r.agentId} className="border-b border-border/60 align-top">
            <td className="px-3 py-2 tabular text-muted-foreground">{i + 1}</td>
            <td className="px-3 py-2 font-medium"><Link to="/" className="hover:underline">{names[r.agentId]}</Link></td>
            <td className="px-3 py-2">{strategyLibrary.strategyFor(r.agentId).name}</td>
            <td className="px-3 py-2 tabular">{r.trades}</td>
            <td className="px-3 py-2 tabular text-bull">{r.wins}</td>
            <td className="px-3 py-2 tabular text-bear">{r.losses}</td>
            <td className="px-3 py-2 tabular">{r.trades ? `${Math.round(r.winRate * 100)}%` : '—'}</td>
            <td className={`px-3 py-2 tabular ${tone(r.realized)}`}>{mask(hideValues, usd(r.realized))}</td>
            <td className={`px-3 py-2 tabular ${tone(r.roiPct)}`}>{pct(r.roiPct)}</td>
            <td className="max-w-[260px] px-3 py-2 text-xs">
              {r.open
                ? <span className={tone(r.unrealized)}>{r.open.side} {r.open.symbol} · em aberto {mask(hideValues, usd(r.unrealized))}</span>
                : <span className="text-muted-foreground">{on ? (wait ? `Reentra em ${wait} s` : 'Procurando entrada…') : 'Desligado'}</span>}
              <span className="mt-0.5 block text-muted-foreground">{bot.messageFor(r.agentId)}</span>
            </td>
          </tr>;
        })}</tbody>
      </table>
    </section>

    <section className="panel p-5">
      <h2 className="mb-2 text-lg font-semibold">Trocas de estratégia</h2>
      <p className="mb-3 text-xs text-muted-foreground">Quando um agente acumula {EVOLUTION.minTrades} operações com prejuízo e menos de {EVOLUTION.minWinRate * 100}% de acerto, ele adota a estratégia mais lucrativa comprovada da equipe (ou cria uma versão refinada) e a próxima entrada já usa a nova tática.</p>
      {bot.evolutionLog.length ? <ul className="space-y-1.5 text-sm">{bot.evolutionLog.slice(0, 20).map(e =>
        <li key={`${e.at}-${e.agentId}`} className="flex flex-wrap gap-x-2"><span className="tabular text-muted-foreground">{time(e.at)}</span><b>{names[e.agentId] ?? e.agentId}</b><span>→ {e.refined ? 'refinou para' : 'adotou'} <b>{e.toName}</b></span><span className="text-muted-foreground">({e.reason})</span></li>)}</ul>
        : <p className="text-sm text-muted-foreground">Nenhuma troca ainda — acontece automaticamente quando um agente atinge {EVOLUTION.minTrades} operações ruins.</p>}
    </section>
  </main>;
}
