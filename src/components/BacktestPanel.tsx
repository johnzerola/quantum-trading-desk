import { useState } from "react";
import { fetchKlines, type Interval } from "@/lib/market";
import { backtestBreakout, backtestRsi, backtestSmaCross, STRATEGIES, type BacktestResult, type StrategyId } from "@/lib/backtest";
import { Button } from "@/components/ui/button";
import { useAgentsCtx } from "@/components/AgentsProvider";
import { History } from "lucide-react";

export function BacktestPanel({ symbol, interval }: { symbol: string; interval: Interval }) {
  const [fast, setFast] = useState(10);
  const [slow, setSlow] = useState(30);
  const { limits } = useAgentsCtx(); // same costs as paper orders
  const { feePct, slippagePct } = limits;
  const [strategy, setStrategy] = useState<StrategyId>("sma");
  const [res, setRes] = useState<BacktestResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async () => {
    setBusy(true); setErr("");
    try { const c = await fetchKlines(symbol, interval, 1000);
      setRes(strategy === "rsi" ? backtestRsi(c, 14, fast, slow, feePct, slippagePct) : strategy === "breakout" ? backtestBreakout(c, slow, feePct, slippagePct) : backtestSmaCross(c, fast, slow, feePct, slippagePct)); }
    catch (e) { setErr(e instanceof Error ? e.message : "Falha no teste"); setRes(null); }
    finally { setBusy(false); }
  };
  const W = 600, H = 120;
  const eq = res?.equity ?? [];
  const lo = Math.min(...eq, 1), hi = Math.max(...eq, 1);
  const d = eq.map((v, i) => `${i ? "L" : "M"}${(i / Math.max(1, eq.length - 1)) * W},${H - ((v - lo) / (hi - lo || 1)) * H}`).join(" ");
  const pct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
  return (
    <section className="panel space-y-4 p-5" aria-label="Teste em dados passados">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="panel-title flex items-center gap-2"><History className="size-4" />Teste em dados passados</p>
          <p className="text-xs text-muted-foreground">{STRATEGIES[strategy].hint} · 1.000 candles reais de {symbol} ({interval}) · taxa {feePct}% + slippage {slippagePct}% por lado (mesmos custos da Carteira) · só compra · resultado passado não garante futuro</p></div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs text-muted-foreground">Estratégia<select value={strategy} onChange={(e) => { const v = e.target.value as StrategyId; setStrategy(v); setRes(null); if (v === "rsi") { setFast(30); setSlow(55); } else if (v === "breakout") { setSlow(20); } else { setFast(10); setSlow(30); } }} className="ml-2 h-9 rounded-xl border bg-background px-2">{(Object.keys(STRATEGIES) as StrategyId[]).map((k) => <option key={k} value={k}>{STRATEGIES[k].label}</option>)}</select></label>
          {strategy !== "breakout" && <label className="text-xs text-muted-foreground">{strategy === "rsi" ? "Compra RSI <" : "Média rápida"}<input type="number" min={2} max={100} value={fast} onChange={(e) => setFast(+e.target.value)} className="ml-2 h-9 w-16 rounded-xl border bg-background px-2 tabular" /></label>}
          <label className="text-xs text-muted-foreground">{strategy === "rsi" ? "Vende RSI >" : strategy === "breakout" ? "Candles (N)" : "Média lenta"}<input type="number" min={3} max={300} value={slow} onChange={(e) => setSlow(+e.target.value)} className="ml-2 h-9 w-16 rounded-xl border bg-background px-2 tabular" /></label>
          <Button onClick={run} disabled={busy}>{busy ? "Testando…" : "Rodar teste"}</Button>
        </div>
      </div>
      {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
      {res && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {([["Retorno da estratégia", pct(res.returnPct), res.returnPct >= 0 ? "text-bull" : "text-bear"], ["Só segurar (comprar e manter)", pct(res.buyHoldPct), res.buyHoldPct >= 0 ? "text-bull" : "text-bear"],
              ["Operações", String(res.trades), ""], ["Taxa de acerto", res.winRate === null ? "—" : `${(res.winRate * 100).toFixed(0)}%`, ""], ["Maior queda", `-${res.maxDrawdownPct.toFixed(2)}%`, "text-bear"]] as const).map(([k, v, c]) => (
              <div key={k} className="rounded-2xl bg-muted p-3"><p className="text-xs font-medium text-muted-foreground">{k}</p><p className={`mt-1 text-base font-bold tabular ${c}`}>{v}</p></div>
            ))}
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="h-28 w-full" aria-label="Curva de capital"><path d={d} fill="none" strokeWidth={1.5} className={res.returnPct >= 0 ? "stroke-bull" : "stroke-bear"} /></svg>
        </>
      )}
    </section>
  );
}
