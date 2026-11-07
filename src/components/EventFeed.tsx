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
    <div className="max-h-[520px] space-y-1 overflow-y-auto text-sm">
      {events.length === 0 && <p className="text-muted-foreground">Aguardando agentes…</p>}
      {events.map((e) => (
        <div key={e.id} className="space-y-1 border-b border-border/50 py-3 animate-in fade-in">
          <div className="flex flex-wrap items-center gap-2"><span className="text-[11px] tabular text-muted-foreground">{new Date(e.ts).toLocaleTimeString("pt-BR")}</span><span className={`rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold ${KIND[e.kind]}`}>{TAG[e.kind]}</span><span className="font-semibold">{name(e.agentId)}{e.toAgentId ? ` → ${name(e.toAgentId)}` : ''}</span></div>
          <p className="break-words leading-relaxed text-foreground/90">{e.message}</p>
        </div>
      ))}
    </div>
  );
}
