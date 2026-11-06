import { useRef, useState } from "react";
import { fetchKlines, fmt, SYMBOLS, type Interval } from "@/lib/market";
import { estimateParams, simulateBatch, summarize } from "@/lib/montecarlo";
import { submitEntry } from "@/lib/backend";
import { useAgentsCtx } from "./AgentsProvider";

type Phase = "idle" | "running" | "done" | "sent";
const STEPS = [
  "Repórter: coletando sentimento das notícias",
  "Técnico: calculando indicadores",
  "Quant: estimando drift e volatilidade",
  "Quant: simulando caminhos Monte Carlo",
  "Gestor de Risco: VaR e tamanho da posição",
  "Orquestrador: votação final",
];

export function MonteCarloRunner() {
  const { pushEvent, setStatus } = useAgentsCtx();
  const [symbol, setSymbol] = useState<string>("BTCUSDT");
  const [interval, setInterval_] = useState<Interval>("1h");
  const [horizon, setHorizon] = useState(24);
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paths, setPaths] = useState<number[][]>([]);
  const [stats, setStats] = useState<ReturnType<typeof summarize> & { last: number } | null>(null);
  const finals = useRef<number[]>([]);

  const run = async () => {
    setPhase("running"); setStep(0); setProgress(0); setPaths([]); setStats(null); finals.current = [];
    setStatus("news", "researching", `Sentimento ${symbol}`);
    await new Promise((r) => setTimeout(r, 700));
    setStep(1); setStatus("tech", "analyzing", `Indicadores ${symbol}`);
    const candles = await fetchKlines(symbol, interval, 500);
    await new Promise((r) => setTimeout(r, 600));
    setStep(2);
    const { mu, sigma, last } = estimateParams(candles);
    await new Promise((r) => setTimeout(r, 500));
    setStep(3); setStatus("quant", "simulating", `MC ${symbol} ${horizon} passos`);
    const total = 5000, batch = 250;
    const drawn: number[][] = [];
    for (let i = 0; i < total; i += batch) {
      const b = simulateBatch(last, mu, sigma, horizon, batch);
      b.forEach((p) => finals.current.push(p[p.length - 1]));
      if (drawn.length < 80) drawn.push(...b.slice(0, 4));
      setPaths([...drawn]);
      setProgress((i + batch) / total);
      await new Promise((r) => setTimeout(r, 40));
    }
    setStep(4); setStatus("risk", "analyzing", "VaR 95%");
    await new Promise((r) => setTimeout(r, 600));
    setStep(5); setStatus("ceo", "meeting", "Votação");
    await new Promise((r) => setTimeout(r, 700));
    const s = summarize(finals.current, last);
    setStats({ ...s, last });
    pushEvent({ agentId: "quant", kind: "signal", message: `MC ${symbol}: P(alta)=${(s.probUp * 100).toFixed(1)}% · VaR95=${(s.var95 * 100).toFixed(2)}%` });
    setPhase("done");
  };

  const confirm = async (side: "LONG" | "SHORT") => {
    if (!stats) return;
    setStatus("exec", "trading", `${side} ${symbol}`);
    await submitEntry({ symbol, side, price: stats.last, probUp: stats.probUp, var95: stats.var95 });
    pushEvent({ agentId: "exec", kind: "trade", message: `Entrada ${side} ${symbol} @ ${fmt(stats.last)}` });
    setPhase("sent");
  };

  // svg geometry
  const all = paths.flat();
  const min = Math.min(...all), max = Math.max(...all);
  const W = 600, H = 260;
  const toPath = (p: number[]) =>
    p.map((v, i) => `${i ? "L" : "M"}${(i / horizon) * W},${H - ((v - min) / (max - min || 1)) * H}`).join(" ");

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <div className="panel space-y-4 p-4">
        <p className="panel-title">Parâmetros</p>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Ativo</span>
          <select value={symbol} onChange={(e) => setSymbol(e.target.value)} className="w-full rounded border bg-input/30 px-2 py-1.5 font-mono">
            {SYMBOLS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Tempo gráfico</span>
          <select value={interval} onChange={(e) => setInterval_(e.target.value as Interval)} className="w-full rounded border bg-input/30 px-2 py-1.5 font-mono">
            {(["15m", "1h", "4h", "1d"] as Interval[]).map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Horizonte (candles): {horizon}</span>
          <input type="range" min={6} max={96} value={horizon} onChange={(e) => setHorizon(+e.target.value)} className="w-full accent-primary" />
        </label>
        <button
          onClick={run}
          disabled={phase === "running"}
          className="w-full rounded bg-primary py-2.5 font-mono text-sm font-bold uppercase tracking-wider text-primary-foreground glow-primary transition-opacity disabled:opacity-50"
        >
          {phase === "running" ? "Processando…" : "Analisar entrada"}
        </button>
        <ol className="space-y-1.5 font-mono text-xs">
          {STEPS.map((s, i) => {
            const state = phase === "idle" ? "wait" : i < step || phase !== "running" ? "ok" : i === step ? "run" : "wait";
            return (
              <li key={s} className={`flex gap-2 ${state === "ok" ? "text-bull" : state === "run" ? "text-primary" : "text-muted-foreground"}`}>
                <span>{state === "ok" ? "✓" : state === "run" ? "◉" : "○"}</span>
                <span className={state === "run" ? "animate-pulse" : ""}>{s}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="panel relative overflow-hidden p-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="panel-title">Caminhos simulados · {Math.round(progress * 5000).toLocaleString("pt-BR")} / 5.000</p>
          <div className="h-1.5 w-40 overflow-hidden rounded bg-muted">
            <div className="h-full bg-primary transition-all" style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
        <div className="relative">
          {phase === "running" && <div className="pointer-events-none absolute inset-x-0 h-1/3 animate-scan bg-gradient-to-b from-transparent via-primary/10 to-transparent" />}
          <svg viewBox={`0 0 ${W} ${H}`} className="h-[300px] w-full">
            {paths.map((p, i) => (
              <path key={i} d={toPath(p)} fill="none" strokeWidth={1} className={p[p.length - 1] >= p[0] ? "stroke-bull/40" : "stroke-bear/40"} />
            ))}
            {paths.length === 0 && (
              <text x={W / 2} y={H / 2} textAnchor="middle" className="fill-muted-foreground font-mono text-xs">Clique em “Analisar entrada”</text>
            )}
          </svg>
        </div>
        {stats && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 font-mono md:grid-cols-5">
              {[
                ["P(alta)", `${(stats.probUp * 100).toFixed(1)}%`, stats.probUp >= 0.5 ? "text-bull" : "text-bear"],
                ["Preço atual", fmt(stats.last), ""],
                ["Mediana", fmt(stats.p50), ""],
                ["P5 / P95", `${fmt(stats.p5)} / ${fmt(stats.p95)}`, ""],
                ["VaR 95%", `${(stats.var95 * 100).toFixed(2)}%`, "text-bear"],
              ].map(([k, v, c]) => (
                <div key={k} className="rounded border bg-muted/40 p-2">
                  <p className="text-[10px] uppercase text-muted-foreground">{k}</p>
                  <p className={`text-sm ${c}`}>{v}</p>
                </div>
              ))}
            </div>
            {phase === "done" ? (
              <div className="flex gap-3">
                <button onClick={() => confirm("LONG")} className="flex-1 rounded border border-bull py-2 font-mono text-sm text-bull hover:bg-bull/10">Confirmar LONG</button>
                <button onClick={() => confirm("SHORT")} className="flex-1 rounded border border-bear py-2 font-mono text-sm text-bear hover:bg-bear/10">Confirmar SHORT</button>
                <button onClick={() => setPhase("idle")} className="rounded border px-4 font-mono text-sm text-muted-foreground">Descartar</button>
              </div>
            ) : phase === "sent" ? (
              <p className="font-mono text-sm text-bull">✓ Ordem enviada ao Executor.</p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
