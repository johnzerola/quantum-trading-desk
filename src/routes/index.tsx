import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { OfficeMap } from "@/components/OfficeMap";
import { EventFeed } from "@/components/EventFeed";
import { CryptoChart } from "@/components/CryptoChart";
import { useAgentsCtx } from "@/components/AgentsProvider";
import { AgentDetail } from "@/components/AgentDetail";
import { OfficeSummary } from "@/components/OfficeSummary";
import { OperationsPanel } from "@/components/OperationsPanel";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, MessagesSquare, Shuffle, UsersRound } from "lucide-react";
import { usePrefs } from "@/components/PrefsProvider";
import { SYMBOLS, type Interval } from "@/lib/market";
import { ResearchPanel } from "@/components/ResearchPanel";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Trade Office — Escritório virtual de agentes de IA" },
      { name: "description", content: "Acompanhe seus agentes e sub-agentes de IA de trade cripto trabalhando em tempo real." },
      { property: "og:title", content: "Trade Office — Escritório virtual de agentes de IA" },
      { property: "og:description", content: "Agentes de IA, gráficos cripto ao vivo, notícias e Monte Carlo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { symbol, setSymbol } = usePrefs();
  const [interval, setInterval_] = useState<Interval>('1m');
  const { agents, events, connected, operations, bot, hydrated } = useAgentsCtx();
  const [starting, setStarting] = useState(false);
  const [startMessage, setStartMessage] = useState("");
  // "Operando" = agents with an open virtual position right now (not demo status).
  const operatingIds = new Set(operations.filter(o => o.simulated && o.status === "open").map(o => o.agentId));
  const startAll = async () => {
    setStarting(true); setStartMessage("");
    const r = await bot.enterAllNow(agents.map(a => a.id));
    setStartMessage(`${r.opened} entrada(s) aberta(s) · ${r.alreadyOpen} já posicionada(s) · ${r.failed} aguardando preço, saldo ou risco. Modo contínuo ligado: depois de cada ganho ou perda, cada agente volta a operar em ~1 min enquanto o app estiver aberto. Tudo SIMULADO.`);
    setStarting(false);
  };
  const [view, setView] = useState<"all" | "conversations">("all");
  const [sel, setSel] = useState<string>("ceo");
  const agent = agents.find((a) => a.id === sel);
  const totalHits = agents.reduce((s, a) => s + a.hits, 0);
  const totalMiss = agents.reduce((s, a) => s + a.misses, 0);

  return (
    <main className="mx-auto grid max-w-[1800px] gap-5 p-3 md:p-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="min-w-0 space-y-4">
        <OfficeMap agents={agents} selected={sel} onSelect={setSel} />
        <OperationsPanel />
        <section className="border-t pt-3" aria-label="Mercado do escritório"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold">Acompanhar mercado · Binance</h2><div className="flex flex-wrap items-center gap-2"><select aria-label="Criptoativo do escritório" value={symbol} onChange={e => setSymbol(e.target.value)} className="h-9 rounded-lg border bg-background px-2 text-sm">{SYMBOLS.map(s => <option key={s} value={s}>{s.replace('USDT','')}/USDT</option>)}</select><select aria-label="Tempo gráfico do escritório" value={interval} onChange={e => setInterval_(e.target.value as Interval)} className="h-9 rounded-lg border bg-background px-2 text-sm">{(['1m','15m','1h','4h','1d'] as Interval[]).map(i => <option key={i}>{i}</option>)}</select><Button asChild size="sm" variant="ghost"><Link to="/mercado">Mercado<ArrowUpRight /></Link></Button></div></div><CryptoChart symbol={symbol} interval={interval} height={280} /></section>
        <ResearchPanel />
      </section>

      <aside className="min-w-0 space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Operando" value={operatingIds.size} cls="text-primary" />
          <Stat label="Agentes" value={agents.length} />
          <Stat label="Acertos" value={totalHits} cls="text-bull" />
          <Stat label="Erros" value={totalMiss} cls="text-bear" />
        </div>
        <Button className="w-full rounded-xl" disabled={!hydrated || starting || operatingIds.size >= agents.length} onClick={() => void startAll()}><UsersRound />{starting ? "Abrindo posições…" : operatingIds.size >= agents.length ? `Todos os ${agents.length} operando (virtual)` : `Operar todos agora (${operatingIds.size}/${agents.length})`}</Button>
        {startMessage && <p role="status" className="rounded-xl bg-secondary p-3 text-xs">{startMessage}</p>}

        <p className="text-xs text-muted-foreground">{connected==='live'?'AGENTES CONECTADOS':'AGENTES / MENSAGENS DE DEMONSTRAÇÃO'}</p>
        <OfficeSummary />
        {agent && <AgentDetail key={agent.id} agent={agent} />}

        <Button asChild className="w-full rounded-xl" size="lg"><Link to="/simulacao"><Shuffle />Analisar com Monte Carlo<ArrowUpRight /></Link></Button>

        <div className="min-w-0">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><MessagesSquare className="size-4 text-info"/>Comunicação dos agentes</h2>
          <div className="mb-2 flex gap-1"><Button variant={view==='all'?'secondary':'ghost'} size="sm" onClick={()=>setView('all')}>Atividade</Button><Button variant={view==='conversations'?'secondary':'ghost'} size="sm" onClick={()=>setView('conversations')}>Delegações</Button></div>
          <EventFeed events={view==='all'?events:events.filter(e=>e.toAgentId)} agents={agents} />
          <Button asChild variant="link" size="sm" className="mt-3"><Link to="/noticias">Notícias & X<ArrowUpRight /></Link></Button>
        </div>
      </aside>
    </main>
  );
}

function Stat({ label, value, cls = "" }: { label: string; value: number; cls?: string }) {
  return (
    <div className="panel p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-bold tracking-tight tabular ${cls}`}>{value}</p>
    </div>
  );
}
