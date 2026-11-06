import type { Agent, AgentEvent } from "@/lib/agents";

const KIND: Record<AgentEvent["kind"], string> = {
  info: "text-muted-foreground",
  signal: "text-info",
  trade: "text-primary",
  hit: "text-bull",
  miss: "text-bear",
};
const TAG: Record<AgentEvent["kind"], string> = { info: "INFO", signal: "SINAL", trade: "ORDEM", hit: "ACERTO", miss: "ERRO" };

export function EventFeed({ events, agents }: { events: AgentEvent[]; agents: Agent[] }) {
  const name = (id: string) => agents.find((a) => a.id === id)?.name ?? id;
  return (
    <div className="max-h-[520px] space-y-1 overflow-y-auto font-mono text-xs">
      {events.length === 0 && <p className="text-muted-foreground">Aguardando agentes…</p>}
      {events.map((e) => (
        <div key={e.id} className="flex gap-2 border-b border-border/50 py-1.5 animate-in fade-in slide-in-from-top-1">
          <span className="shrink-0 text-muted-foreground">{new Date(e.ts).toLocaleTimeString("pt-BR")}</span>
          <span className={`w-14 shrink-0 ${KIND[e.kind]}`}>{TAG[e.kind]}</span>
          <span className="shrink-0 text-primary">{name(e.agentId)}</span>
          <span className="text-foreground/90">{e.message}</span>
        </div>
      ))}
    </div>
  );
}
