import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Database, Building2, CandlestickChart, Eye, EyeOff, Newspaper, Plug, Shuffle, Zap, Wallet, Radio, ListOrdered, SlidersHorizontal, GitCompareArrows, BookOpen, Trophy } from "lucide-react";
import { Button } from "./ui/button";
import { PriceTape, NewsTape } from "./Tapes";
import { QUALITY_LABEL } from "@/lib/performance";
import { useAgentsCtx } from "./AgentsProvider";
import { usePrefs } from "./PrefsProvider";

const NAV = [
  { to: "/", label: "Escritório", icon: Building2 },
  { to: "/mercado", label: "Mercado", icon: CandlestickChart },
  { to: "/noticias", label: "Notícias", icon: Newspaper },
  { to: "/simulacao", label: "Monte Carlo", icon: Shuffle },
  { to: "/carteira", label: "Carteira", icon: Wallet },
  { to: "/operacoes", label: "Operações", icon: ListOrdered },
  { to: "/estrategias", label: "Estratégias", icon: SlidersHorizontal },
  { to: "/comparacao", label: "Comparar", icon: GitCompareArrows },
  { to: "/banco", label: "Banco", icon: Database },
  { to: "/motor", label: "Motor", icon: Radio },
  { to: "/desempenho", label: "Desempenho", icon: Trophy },
  { to: "/conhecimento", label: "Conhecimento", icon: BookOpen },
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
      const item = NAV[i];
      if (item) navigate({ to: item.to });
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
  const [scrolled, setScrolled] = useState(false);
  const [headlines, setHeadlines] = useState(true);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 48);
    update(); window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  useEffect(() => {
    if (!headlines) return;
    const timer = setTimeout(() => setHeadlines(false), 20_000);
    return () => clearTimeout(timer);
  }, [headlines]);

  return (
    <header className="glass sticky top-0 z-40 border-b">
      <div className="mx-auto flex max-w-[1800px] items-center gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-base font-extrabold tracking-tight">
          <span className="grid size-8 place-items-center rounded-xl bg-primary text-primary-foreground glow-primary"><Zap className="size-4" /></span>
          Trade Office
        </Link>
        <nav className="ml-2 hidden gap-1 lg:flex">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} preload="intent" className="whitespace-nowrap rounded-full px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" activeProps={{ className: "bg-accent !text-foreground" }} activeOptions={{ exact: true }}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-xs">
          <Button size="icon" variant="ghost" onClick={() => { const show = scrolled || !headlines; if (scrolled) window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); setHeadlines(show); }} aria-label={!scrolled && headlines ? "Recolher manchetes" : "Mostrar manchetes"} title={!scrolled && headlines ? "Recolher manchetes" : "Mostrar manchetes"} aria-pressed={!scrolled && headlines}><Radio /></Button>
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
      <div className="tape-reveal" data-open={!scrolled}><div className="min-h-0 overflow-hidden"><PriceTape /></div></div>
      <div className="tape-reveal" data-open={!scrolled && headlines}><div className="min-h-0 overflow-hidden"><NewsTape /></div></div>
    </header>
  );
}

export function BottomNav() {
  return (
    <nav className="glass fixed inset-x-0 bottom-0 z-40 flex justify-around overflow-x-auto border-t px-1 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 lg:hidden" aria-label="Navegação principal">
      {NAV.map((n) => (
        <Link key={n.to} to={n.to} preload="intent" className="flex min-w-[64px] flex-1 flex-col items-center gap-0.5 rounded-xl px-0.5 py-1 text-[9px] font-medium text-muted-foreground" activeProps={{ className: "!text-primary" }} activeOptions={{ exact: true }}>
          <n.icon className="size-5" />
          {n.label}
        </Link>
      ))}
    </nav>
  );
}
