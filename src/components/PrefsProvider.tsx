import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { detectQuality, type Quality } from "@/lib/performance";

type Prefs = { quality: Quality; setQuality: (q: Quality) => void; autonomous: boolean; setAutonomous: (v: boolean) => void; hideValues: boolean; setHideValues: (v: boolean) => void };
const Ctx = createContext<Prefs | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [quality, setQ] = useState<Quality>("balanced");
  const [autonomous, setA] = useState(true);
  const [hideValues, setH] = useState(false);
  useEffect(() => {
    const saved = localStorage.getItem("prefs");
    if (saved) { try { const p = JSON.parse(saved); setQ(p.quality ?? "balanced"); setA(p.autonomous ?? true); setH(!!p.hideValues); return; } catch { /* ignore */ } }
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean }; getBattery?: () => Promise<{ level: number; charging: boolean }> };
    const base = { cores: nav.hardwareConcurrency, memory: nav.deviceMemory, saveData: nav.connection?.saveData };
    setQ(detectQuality(base));
    nav.getBattery?.().then(b => { if (!b.charging && b.level < 0.2) setQ(detectQuality({ ...base, batteryLow: true })); }).catch(() => {});
  }, []);
  const persist = (p: Partial<{ quality: Quality; autonomous: boolean; hideValues: boolean }>) => {
    const next = { quality, autonomous, hideValues, ...p };
    localStorage.setItem("prefs", JSON.stringify(next));
  };
  const value: Prefs = {
    quality, autonomous, hideValues,
    setQuality: q => { setQ(q); persist({ quality: q }); },
    setAutonomous: v => { setA(v); persist({ autonomous: v }); },
    setHideValues: v => { setH(v); persist({ hideValues: v }); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs() { const c = useContext(Ctx); if (!c) throw new Error("usePrefs fora do provider"); return c; }
export const mask = (hide: boolean, s: string) => (hide ? "••••" : s);
