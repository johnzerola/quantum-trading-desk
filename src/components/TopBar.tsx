import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Building2, CandlestickChart, Eye, EyeOff, Newspaper, Plug, Shuffle, Zap, Wallet } from "lucide-react";
import { fetchTickers, type Ticker } from "@/lib/market";
import { QUALITY_LABEL } from "@/lib/performance";
import { useAgentsCtx } from "./AgentsProvider";
import { usePrefs } from "./PrefsProvider";

const NAV = [
  { to: "/", label: "Escritório", icon: Building2 },
  { to: "/mercado", label: "Mercado", icon: CandlestickChart },
  { to: "/noticias", label: "Notícias", icon: Newspaper },
  { to: "/simulacao", label: "Monte Carlo", icon: Shuffle },
  { to: "/carteira", label: "Carteira", icon: Wallet },
  { to: "/integracao", label: "Integração", icon: Plug },
] as const;

function useShortcuts() {
  const navigate = useNavigate();
  const { quality, setQuality } = usePrefs();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest("input,textarea,select,[contenteditable]")) return;
      const i = Number(e.key) - 1;
      if (i >= 0 && i < NAV.length) navigate({ to: NAV[i]!.to });
      if (e.key.toLowerCase() === "e") setQuality(quality === "eco" ? "balanced" : "eco");
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [navigate, quality, setQuality]);
}

export function TopBar() {
  const { connected } = useAgentsCtx();
  const { hideValues, setHideValues, quality, setQuality } = usePrefs();
  useShortcuts();
  const [tickers, setTickers] = useState<Ticker[]>([]);
  useEffect(() => {
    const load = () => { if (!document.hidden) fetchTickers().then(setTickers).catch(() => {}); };
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);

  return (
    <header className="glass sticky top-0 z-40 border-b">
      <div className="mx-auto flex max-w-[1800px] items-center gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-base font-extrabold tracking-tight">
          <span className="grid size-8 place-items-center rounded-xl bg-primary text-primary-foreground glow-primary"><Zap className="size-4" /></span>
          Trade Office
        </Link>
        <nav className="ml-4 hidden gap-1 md:flex">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} preload="intent" className="rounded-full px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" activeProps={{ className: "bg-accent !text-foreground" }} activeOptions={{ exact: true }}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-xs">
          <button onClick={() => setQuality(quality === "eco" ? "balanced" : "eco")} className={`hidden rounded-full px-3 py-1.5 font-semibold sm:inline-flex ${quality === "eco" ? "bg-bull/15 text-bull" : "bg-muted text-muted-foreground"}`} title="Alternar modo econômico (tecla E)">
            {quality === "eco" ? "🌿 Econômico" : QUALITY_LABEL[quality]}
          </button>
          <button onClick={() => setHideValues(!hideValues)} className="grid size-8 place-items-center rounded-full bg-muted text-muted-foreground hover:text-foreground" aria-label={hideValues ? "Mostrar valores" : "Ocultar valores"} title={hideValues ? "Mostrar valores" : "Ocultar valores"}>
            {hideValues ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
          <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 font-medium">
            <span className={`size-2 rounded-full ${connected === "live" ? "bg-bull glow-bull" : connected === "connecting" ? "animate-pulse bg-info" : "bg-primary"}`} />
            <span className="hidden text-muted-foreground sm:inline">{connected === "live" ? "Backend ao vivo" : connected === "connecting" ? "Conectando…" : "Simulação"}</span>
          </span>
        </div>
      </div>
      <div className="flex gap-6 overflow-x-auto border-t px-4 py-1.5 text-xs tabular">
        {tickers.map((t) => {
          const ch = +t.priceChangePercent;
          return (
            <span key={t.symbol} className="flex shrink-0 gap-2">
              <span className="font-semibold text-muted-foreground">{t.symbol.replace("USDT", "")}</span>
              <span>{(+t.lastPrice).toLocaleString("en-US", { maximumFractionDigits: 4 })}</span>
              <span className={ch >= 0 ? "text-bull" : "text-bear"}>{ch >= 0 ? "+" : ""}{ch.toFixed(2)}%</span>
            </span>
          );
        })}
      </div>
    </header>
  );
}

export function BottomNav() {
  return (
    <nav className="glass fixed inset-x-0 bottom-0 z-40 flex justify-around border-t px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 md:hidden" aria-label="Navegação principal">
      {NAV.map((n) => (
        <Link key={n.to} to={n.to} preload="intent" className="flex min-w-14 flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-medium text-muted-foreground" activeProps={{ className: "!text-primary" }} activeOptions={{ exact: true }}>
          <n.icon className="size-5" />
          {n.label}
        </Link>
      ))}
    </nav>
  );
}
