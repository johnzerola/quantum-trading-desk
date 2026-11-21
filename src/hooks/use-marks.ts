import { useEffect, useMemo, useState } from "react";
import { subscribeLive, type LiveState } from "@/lib/live-prices";
import type { Marks } from "@/lib/trading";

/** Real-time live state from the shared Binance stream. */
export function useLive(active = true) {
  const [s, setS] = useState<LiveState>({ prices: {}, live: false, updatedAt: null });
  useEffect(() => (active ? subscribeLive(setS) : undefined), [active]);
  return s;
}

/** Real Binance last prices, streamed (no polling stutter). */
export function useMarks(active: boolean) {
  const s = useLive(active);
  const marks: Marks = useMemo(() => Object.fromEntries(Object.values(s.prices).map((p) => [p.symbol, p.price])), [s.prices]);
  return { marks, updatedAt: s.updatedAt, live: s.live };
}
