import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { STATUS_LABEL } from "@/lib/agents";
import { summarizeOffice } from "@/lib/summary.functions";
import { useAgentsCtx } from "./AgentsProvider";

export function OfficeSummary() {
  const { agents, events, connected } = useAgentsCtx();
  const run = useServerFn(summarizeOffice);
  const [state, setState] = useState<{ text: string | null; error: string | null; source: "live" | "demo"; at: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const name = (id?: string) => agents.find((a) => a.id === id)?.name ?? id ?? "";

  const go = async () => {
    const source = connected === "live" ? "live" : "demo";
    setBusy(true);
    try {
      const r = await run({ data: {
        source,
        agents: agents.map((a) => ({ name: a.name, role: a.role, status: STATUS_LABEL[a.status], task: a.task })),
        events: events.slice(0, 40).map((e) => ({ time: new Date(e.ts).toLocaleTimeString("pt-BR"), from: name(e.agentId), ...(e.toAgentId ? { to: name(e.toAgentId) } : {}), kind: e.kind, message: e.message })),
      } });
      setState({ text: r.summary, error: r.error, source, at: Date.now() });
    } catch {
      setState({ text: null, error: "Não foi possível gerar o resumo agora.", source, at: Date.now() });
    } finally { setBusy(false); }
  };

  return (
    <section className="panel p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><span className="grid size-7 place-items-center rounded-lg bg-primary/15 text-primary"><Sparkles className="size-4" /></span>Resumo do escritório</h2>
        <Button size="sm" variant={state ? "ghost" : "default"} onClick={go} disabled={busy}>
          {busy ? <RotateCw className="animate-spin" /> : state ? <RotateCw /> : <Sparkles />}{busy ? "Resumindo…" : state ? "Atualizar" : "Resumir"}
        </Button>
      </div>
      {!state && !busy && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Gera, quando você pedir, um resumo das mensagens e tarefas dos agentes. Apenas descreve — não recomenda nem executa operações.</p>}
      {busy && <div className="mt-3 space-y-2" aria-hidden><div className="h-3 w-full animate-pulse rounded bg-muted" /><div className="h-3 w-4/5 animate-pulse rounded bg-muted" /><div className="h-3 w-2/3 animate-pulse rounded bg-muted" /></div>}
      {state && !busy && (
        <div className="mt-3 space-y-2">
          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${state.source === "live" ? "bg-bull/15 text-bull" : "bg-info/15 text-info"}`}>
            {state.source === "live" ? "Dados reais do backend" : "Dados de demonstração"}
          </span>
          {state.error ? <p role="alert" className="text-sm text-bear">{state.error}</p> : <p className="whitespace-pre-line text-sm leading-relaxed">{state.text}</p>}
          <p className="text-[11px] text-muted-foreground">Gerado por IA às {new Date(state.at).toLocaleTimeString("pt-BR")} · não é recomendação de investimento</p>
        </div>
      )}
    </section>
  );
}
