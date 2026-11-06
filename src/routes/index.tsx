import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { OfficeMap } from "@/components/OfficeMap";
import { EventFeed } from "@/components/EventFeed";
import { CryptoChart } from "@/components/CryptoChart";
import { useAgentsCtx } from "@/components/AgentsProvider";
import { STATUS_LABEL } from "@/lib/agents";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Trade Office — Escritório virtual de agentes de IA" },
      { name: "description", content: "Acompanhe seus agentes e sub-agentes de IA de trade cripto trabalhando em tempo real." },
      { property: "og:title", content: "Trade Office — Escritório virtual de agentes de IA" },
      { property: "og:description", content: "Agentes de IA, gráficos cripto ao vivo, notícias e Monte Carlo." },
    ],
  }),
  component: Index,
});

function Index() {
  const { agents, events } = useAgentsCtx();
  const [sel, setSel] = useState<string>("ceo");
  const agent = agents.find((a) => a.id === sel);
  const totalHits = agents.reduce((s, a) => s + a.hits, 0);
  const totalMiss = agents.reduce((s, a) => s + a.misses, 0);

  return (
    <main className="grid gap-4 p-4 xl:grid-cols-[1fr_400px]">
      <section className="space-y-4">
        <OfficeMap agents={agents} selected={sel} onSelect={setSel} />
        <div className="panel p-2">
          <CryptoChart symbol="BTCUSDT" interval="1m" height={280} />
        </div>
      </section>

      <aside className="space-y-4">
        <div className="grid grid-cols-3 gap-2 font-mono">
          <Stat label="Agentes" value={agents.length} />
          <Stat label="Acertos" value={totalHits} cls="text-bull" />
          <Stat label="Erros" value={totalMiss} cls="text-bear" />
        </div>

        {agent && (
          <div className="panel space-y-2 p-4">
            <p className="panel-title">Agente selecionado</p>
            <div className="flex items-center gap-3">
              <span className="text-3xl">{agent.emoji}</span>
              <div>
                <p className="font-semibold">{agent.name}</p>
                <p className="text-xs text-muted-foreground">{agent.role}</p>
              </div>
            </div>
            <div className="font-mono text-xs">
              <p>Status: <span className="text-primary">{STATUS_LABEL[agent.status]}</span></p>
              <p>Tarefa: {agent.task}</p>
              {agent.parentId && <p className="text-info">Sub-agente de {agents.find((a) => a.id === agent.parentId)?.name}</p>}
              <p>Taxa de acerto: {agent.hits + agent.misses ? Math.round((agent.hits / (agent.hits + agent.misses)) * 100) : 0}%</p>
            </div>
          </div>
        )}

        <Link to="/simulacao" className="block rounded bg-primary py-3 text-center font-mono text-sm font-bold uppercase tracking-wider text-primary-foreground glow-primary">
          ▶ Rodar Monte Carlo antes de entrar
        </Link>

        <div className="panel p-4">
          <p className="panel-title mb-2">Comunicação dos agentes</p>
          <EventFeed events={events} agents={agents} />
        </div>
      </aside>
    </main>
  );
}

function Stat({ label, value, cls = "" }: { label: string; value: number; cls?: string }) {
  return (
    <div className="panel p-3">
      <p className="text-[10px] uppercase text-muted-foreground">{label}</p>
      <p className={`text-xl ${cls}`}>{value}</p>
    </div>
  );
}
