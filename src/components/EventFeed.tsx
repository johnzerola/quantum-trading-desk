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
        <div key={e.id} className="space-y-1 border-b border-border/50 py-2.5 animate-in fade-in">
          <div className="flex flex-wrap items-center gap-2"><span className="text-[10px] text-muted-foreground">{new Date(e.ts).toLocaleTimeString("pt-BR")}</span><span className={`text-[10px] ${KIND[e.kind]}`}>{TAG[e.kind]}</span><span className="text-primary">{name(e.agentId)}{e.toAgentId ? ` → ${name(e.toAgentId)}` : ''}</span></div>
          <p className="break-words leading-relaxed text-foreground/90">{e.message}</p>
        </div>
      ))}
    </div>
  );
}
