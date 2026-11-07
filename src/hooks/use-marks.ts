import { useEffect, useState } from "react";
import { fetchTickers } from "@/lib/market";
import type { Marks } from "@/lib/trading";

/** Real Binance last prices, polled while `active`. */
export function useMarks(active: boolean, everyMs = 10_000) {
  const [marks, setMarks] = useState<Marks>({});
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  useEffect(() => {
    if (!active) return;
    let dead = false;
    const load = () => fetchTickers().then((ts) => { if (!dead) { setMarks(Object.fromEntries(ts.map((t) => [t.symbol, +t.lastPrice]))); setUpdatedAt(Date.now()); } }).catch(() => {});
    load();
    const id = setInterval(load, everyMs);
    return () => { dead = true; clearInterval(id); };
  }, [active, everyMs]);
  return { marks, updatedAt };
}
