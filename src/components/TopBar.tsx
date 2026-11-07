import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { fetchTickers, type Ticker } from "@/lib/market";
import { useAgentsCtx } from "./AgentsProvider";

const NAV = [
  { to: "/", label: "Escritório" },
  { to: "/mercado", label: "Mercado" },
  { to: "/noticias", label: "Notícias" },
  { to: "/simulacao", label: "Monte Carlo" },
  { to: "/integracao", label: "Integração" },
] as const;

export function TopBar() {
  const { connected } = useAgentsCtx();
  const [tickers, setTickers] = useState<Ticker[]>([]);
  useEffect(() => {
    const load = () => fetchTickers().then(setTickers).catch(() => {});
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="flex flex-wrap items-center gap-3 px-4 py-2.5">
        <Link to="/" className="flex items-center gap-2 font-mono text-sm font-bold tracking-widest text-primary">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-primary glow-primary" /> TRADE//OFFICE
        </Link>
        <nav className="order-3 flex w-full gap-1 overflow-x-auto md:order-none md:w-auto">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              preload="intent"
              className="shrink-0 rounded px-3 py-1.5 font-mono text-xs uppercase text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              activeProps={{ className: "bg-accent text-primary" }}
              activeOptions={{ exact: true }}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 font-mono text-xs">
          <span className={`h-2 w-2 rounded-full ${connected === "live" ? "bg-bull glow-bull" : "bg-primary"}`} />
          <span className="text-muted-foreground">{connected === "live" ? "BACKEND AO VIVO" : connected === "connecting" ? "CONECTANDO…" : "MODO SIMULAÇÃO"}</span>
        </div>
      </div>
      <div className="flex gap-6 overflow-x-auto border-t px-4 py-1.5 font-mono text-xs">
        {tickers.map((t) => {
          const ch = +t.priceChangePercent;
          return (
            <span key={t.symbol} className="flex shrink-0 gap-2">
              <span className="text-muted-foreground">{t.symbol.replace("USDT", "")}</span>
              <span>{(+t.lastPrice).toLocaleString("en-US", { maximumFractionDigits: 4 })}</span>
              <span className={ch >= 0 ? "text-bull" : "text-bear"}>{ch >= 0 ? "+" : ""}{ch.toFixed(2)}%</span>
            </span>
          );
        })}
      </div>
    </header>
  );
}
