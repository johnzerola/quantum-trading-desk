import { useRef, useState } from "react";
import { fetchKlines, fmt, SYMBOLS, type Interval } from "@/lib/market";
import { estimateParams, simulateBatch, bootstrapBatch, summarize, MONTE_CARLO_PATHS, type SimulationModel } from "@/lib/montecarlo";
import { submitEntry } from "@/lib/backend";
import { useAgentsCtx } from "./AgentsProvider";
import { Button } from "@/components/ui/button";
import { Play, Check, X } from "lucide-react";
import { API_URL } from "@/lib/backend";
import { checkOrder, dailyPnl, openPaper, paperAccount, type RiskCheck } from "@/lib/trading";
import { useMarks } from "@/hooks/use-marks";
import { fetchTickers } from "@/lib/market";
import { BacktestPanel } from "./BacktestPanel";
import { StrategyLabPanel } from "./StrategyLabPanel";
import { Link } from "@tanstack/react-router";
import { usePrefs } from "./PrefsProvider";

type Phase = "idle" | "running" | "done" | "sent" | "submitting";
const STEPS = [
  "Binance: carregando histórico de preços",
  "Quant: calculando retornos históricos",
  "Quant: estimando drift e volatilidade",
  "Quant: simulando caminhos Monte Carlo",
  "Risco: calculando VaR e percentis",
  "Análise pronta para sua decisão",
];

export function MonteCarloRunner() {
  const { pushEvent, setStatus, recordOperation, operations, limits, agents } = useAgentsCtx();
  const [sizeUsd, setSizeUsd] = useState(100);
  const [agentId, setAgentId] = useState("quant");
  const [blocked, setBlocked] = useState<RiskCheck | null>(null);
  const { marks } = useMarks(true);
  const [error, setError] = useState("");
  const { symbol, setSymbol } = usePrefs();
  const [model, setModel] = useState<SimulationModel>("gbm");
  const [interval, setInterval_] = useState<Interval>("1h");
  const [horizon, setHorizon] = useState(24);
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paths, setPaths] = useState<number[][]>([]);
  const [stats, setStats] = useState<ReturnType<typeof summarize> & { last: number } | null>(null);
  const finals = useRef<number[]>([]);
  const reset = () => { setPhase("idle"); setStats(null); setPaths([]); setProgress(0); setStep(0); setError(""); finals.current = []; };

  const run = async () => {
    setError("");
    try {
    setPhase("running"); setStep(0); setProgress(0); setPaths([]); setStats(null); finals.current = [];
    setStatus("quant", "analyzing", `Histórico ${symbol}`);
    setStep(1); setStatus("tech", "analyzing", `Indicadores ${symbol}`);
    const candles = await fetchKlines(symbol, interval, 500);
    setStep(2);
    const { mu, sigma, last, returns } = estimateParams(candles);
    setStep(3); setStatus("quant", "simulating", `MC ${symbol} ${horizon} passos`);
    const total = MONTE_CARLO_PATHS, batch = 250;
    const drawn: number[][] = [];
    for (let i = 0; i < total; i += batch) {
      const b = model === "bootstrap" ? bootstrapBatch(last, returns, horizon, batch) : simulateBatch(last, mu, sigma, horizon, batch);
      b.forEach((p) => finals.current.push(p[p.length - 1]));
      if (drawn.length < 80) drawn.push(...b.slice(0, 4));
      setPaths([...drawn]);
      setProgress((i + batch) / total);
      await new Promise((r) => setTimeout(r, 0));
    }
    setStep(4); setStatus("risk", "analyzing", "VaR 95%");
    setStep(5); setStatus("ceo", "meeting", "Aguardando sua decisão");
    const s = summarize(finals.current, last);
    setStats({ ...s, last });
    pushEvent({ agentId: "quant", kind: "signal", message: `Simulação ${model} · 10.000 caminhos ${symbol}: P(alta)=${(s.probUp * 100).toFixed(1)}% · VaR95=${(s.var95 * 100).toFixed(2)}%` });
    setPhase("done");
    } catch (e) { setError(e instanceof Error ? e.message : "Falha na análise"); setPhase("idle"); setPaths([]); setProgress(0); }
  };

  const confirm = async (side: "LONG" | "SHORT") => {
    if (!stats) return;
    setError(""); setBlocked(null);
    // Mandatory risk gate before any order, paper or backend.
    const acct = paperAccount(operations, marks);
    const check = checkOrder({ notionalUsd: sizeUsd, dailyPnlUsd: dailyPnl(operations, marks, Date.now()), limits, cashUsd: API_URL ? undefined : acct.cash });
    if (!check.ok) { setBlocked(check); pushEvent({ agentId: "risk", kind: "miss", message: `Ordem bloqueada: ${check.reasons[0]}` }); return; }
    setPhase("submitting");
    try {
    setStatus("exec", "trading", `${side} ${symbol}`);
    if (API_URL) {
      await submitEntry({ symbol, side, price: stats.last, notionalUsd: sizeUsd, agentId, probUp: stats.probUp, var95: stats.var95 });
      pushEvent({ agentId: "exec", kind: "trade", message: `Entrada ${side} ${symbol} enviada ao backend` });
    } else {
      // Paper fill at the current real Binance price.
      const t = (await fetchTickers()).find((x) => x.symbol === symbol);
      const px = t ? +t.lastPrice : NaN;
      if (!Number.isFinite(px) || px <= 0) throw new Error("Sem preço real agora; ordem simulada não registrada");
      const fill = openPaper(px, side, sizeUsd, limits);
      recordOperation({ symbol, side, ...fill, agentId, status: "open", simulated: true });
      pushEvent({ agentId: "exec", kind: "trade", message: `Simulado: ${side} ${symbol} ${sizeUsd} USDT @ ${fmt(fill.entry)} (mercado ${fmt(px)}, taxa ${fill.feeIn.toFixed(2)} USDT)` });
    }
    setPhase("sent");
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível enviar a ordem"); setPhase("done"); }
  };

  // svg geometry
  const all = paths.flat();
  const min = Math.min(...all), max = Math.max(...all);
  const W = 600, H = 260;
  const toPath = (p: number[]) =>
    p.map((v, i) => `${i ? "L" : "M"}${(i / horizon) * W},${H - ((v - min) / (max - min || 1)) * H}`).join(" ");

  return (
    <div className="space-y-4">
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <div className="panel space-y-4 p-5">
        <p className="panel-title">Parâmetros</p>
        <label className="block space-y-1 text-sm"><span className="text-muted-foreground">Modelo de risco</span><select aria-label="Modelo de risco" disabled={phase === "running" || phase === "submitting"} value={model} onChange={e => { setModel(e.target.value as SimulationModel); reset(); }} className="h-10 w-full rounded-xl border bg-background px-3"><option value="gbm">GBM · retornos log-normais</option><option value="bootstrap">Bootstrap · retornos históricos</option></select></label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Ativo</span>
          <select disabled={phase === "running" || phase === "submitting"} value={symbol} onChange={(e) => { setSymbol(e.target.value); reset(); }} className="h-10 w-full rounded-xl border bg-background px-3">
            {SYMBOLS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Tempo gráfico</span>
          <select disabled={phase === "running" || phase === "submitting"} value={interval} onChange={(e) => { setInterval_(e.target.value as Interval); reset(); }} className="h-10 w-full rounded-xl border bg-background px-3">
            {(["15m", "1h", "4h", "1d"] as Interval[]).map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-muted-foreground">Horizonte (candles): {horizon}</span>
          <input disabled={phase === "running" || phase === "submitting"} type="range" min={6} max={96} value={horizon} onChange={(e) => { setHorizon(+e.target.value); reset(); }} className="w-full accent-primary" />
        </label>
        <Button
          onClick={run}
          disabled={phase === "running" || phase === "submitting"}
          className="w-full rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground glow-primary transition-[opacity,transform] active:scale-[0.98] disabled:opacity-50"
        >
          <Play />{phase === "running" ? "Processando…" : "Analisar entrada"}
        </Button>
        <p className="text-xs text-muted-foreground">10.000 cenários estatísticos, não 10.000 análises de IA. {model === "gbm" ? "GBM assume volatilidade constante e retornos log-normais." : "Bootstrap reamostra retornos sem preservar sua sequência."} Não inclui notícias nem custos de ordens; não prevê entradas lucrativas.</p>
        {error && <p role="alert" className="text-sm text-bear">{error}</p>}
        <ol className="space-y-2 text-sm">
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

      <div className="panel relative min-w-0 overflow-hidden p-5">
        <div className="mb-2 flex items-center justify-between">
          <p className="panel-title">Caminhos simulados · {Math.round(progress * MONTE_CARLO_PATHS).toLocaleString("pt-BR")} / 10.000</p>
          <div className="h-1.5 w-40 overflow-hidden rounded-full bg-muted">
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
              <text x={W / 2} y={H / 2} textAnchor="middle" className="fill-muted-foreground text-sm">Clique em “Analisar entrada”</text>
            )}
          </svg>
        </div>
        {stats && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              {[
                ["P(alta)", `${(stats.probUp * 100).toFixed(1)}%`, stats.probUp >= 0.5 ? "text-bull" : "text-bear"],
                ["Base do histórico", fmt(stats.last), ""],
                ["Mediana", fmt(stats.p50), ""],
                ["P5 / P95", `${fmt(stats.p5)} / ${fmt(stats.p95)}`, ""],
                ["VaR 95%", `${(stats.var95 * 100).toFixed(2)}%`, "text-bear"],
              ].map(([k, v, c]) => (
                <div key={k} className="min-w-0 rounded-2xl bg-muted p-3">
                  <p className="text-xs font-medium text-muted-foreground">{k}</p>
                  <p className={`mt-1 break-words text-base font-bold tabular ${c}`}>{v}</p>
                </div>
              ))}
            </div>
            {phase === "done" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm"><span className="text-muted-foreground">Tamanho da ordem (USDT) · máx. {limits.maxOrderUsd} · custos: taxa {limits.feePct}% + slippage {limits.slippagePct}% por lado</span>
                  <input type="number" min={1} step={10} value={sizeUsd} onChange={(e) => setSizeUsd(+e.target.value)} className="h-10 w-full rounded-xl border bg-background px-3 tabular" /></label>
                <label className="space-y-1 text-sm"><span className="text-muted-foreground">Agente responsável (placar)</span>
                  <select value={agentId} onChange={(e) => setAgentId(e.target.value)} className="h-10 w-full rounded-xl border bg-background px-3">{agents.map((a) => <option key={a.id} value={a.id}>{a.emoji} {a.name}</option>)}</select></label>
              </div>
            )}
            {limits.killSwitch && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">Trava de emergência ativada — ordens bloqueadas. <Link to="/carteira" className="underline">Desativar em Carteira & Risco</Link></p>}
            {blocked && <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"><p className="font-semibold">Controle de risco bloqueou a ordem</p><ul className="mt-1 list-disc pl-5">{blocked.reasons.map((r) => <li key={r}>{r}</li>)}</ul></div>}
            {phase === "done" ? (
              <div className="flex flex-wrap gap-3">
                <Button variant="outline" onClick={() => confirm("LONG")} className="flex-1 border-bull text-bull"><Check />Confirmar LONG</Button>
                <Button variant="outline" onClick={() => confirm("SHORT")} className="flex-1 border-bear text-bear"><Check />Confirmar SHORT</Button>
                <Button size="icon" variant="ghost" title="Descartar análise" aria-label="Descartar análise" onClick={reset}><X /></Button>
              </div>
            ) : phase === "sent" ? (
              <p role="status" className="text-sm font-semibold text-bull">{API_URL ? "✓ Ordem enviada ao Executor." : `✓ Ordem simulada aberta com saldo virtual · ${sizeUsd} USDT ao preço real atual, sem dinheiro real.`}</p>
            ) : phase === "submitting" ? <p role="status" className="text-primary">Enviando ordem…</p> : null}
          </div>
        )}
      </div>
    </div>
    <BacktestPanel symbol={symbol} interval={interval} />
    <StrategyLabPanel symbol={symbol} interval={interval} />
    </div>
  );
}
