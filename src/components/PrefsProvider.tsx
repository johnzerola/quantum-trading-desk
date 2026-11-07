import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { type Quality } from "@/lib/performance";
import { TAPE } from "@/lib/live-prices";

type Prefs = { symbol: string; setSymbol: (s: string) => void; quality: Quality; setQuality: (q: Quality) => void; autonomous: boolean; setAutonomous: (v: boolean) => void; hideValues: boolean; setHideValues: (v: boolean) => void };
const Ctx = createContext<Prefs | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [quality, setQ] = useState<Quality>("balanced");
  const [autonomous, setA] = useState(true);
  const [hideValues, setH] = useState(false);
  const [symbol, setS] = useState<string>("BTCUSDT");
  useEffect(() => {
    const saved = localStorage.getItem("prefs");
    // Always open in "balanced"; quality changes last only for the current visit.
    if (saved) { try { const p = JSON.parse(saved); setA(p.autonomous ?? true); setH(!!p.hideValues); if (TAPE.some(s => s === p.symbol)) setS(p.symbol); } catch { /* ignore */ } }
  }, []);
  const persist = (p: Partial<{ symbol: string; quality: Quality; autonomous: boolean; hideValues: boolean }>) => {
    const next = { symbol, quality, autonomous, hideValues, ...p };
    localStorage.setItem("prefs", JSON.stringify(next));
  };
  const value: Prefs = {
    symbol, setSymbol: s => { if (TAPE.some(t => t === s)) { setS(s); persist({ symbol: s }); } }, quality, autonomous, hideValues,
    setQuality: q => { setQ(q); persist({ quality: q }); },
    setAutonomous: v => { setA(v); persist({ autonomous: v }); },
    setHideValues: v => { setH(v); persist({ hideValues: v }); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs() { const c = useContext(Ctx); if (!c) throw new Error("usePrefs fora do provider"); return c; }
export const mask = (hide: boolean, s: string) => (hide ? "••••" : s);
