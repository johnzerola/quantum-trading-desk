import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { newsQuery } from "@/lib/news-query";
import { useLive } from "@/hooks/use-marks";
import { TAPE, type LivePrice } from "@/lib/live-prices";
import type { NewsItem } from "@/lib/news.functions";
import { fmt } from "@/lib/market";

function PriceChip({ p, sym }: { p?: LivePrice; sym: string }) {
  const prev = useRef<number | undefined>(undefined);
  const [flash, setFlash] = useState("");
  useEffect(() => {
    if (p && prev.current !== undefined && p.price !== prev.current) setFlash(p.price > prev.current ? "flash-up" : "flash-down");
    prev.current = p?.price;
  }, [p?.price]);
  const up = (p?.changePct ?? 0) >= 0;
  return (
    <span className={`flex shrink-0 items-center gap-2 rounded-md px-2 py-0.5 ${flash}`}>
      <span className="font-semibold text-muted-foreground">{sym.replace("USDT", "")}</span>
      <span className="tabular inline-block min-w-[10ch] text-right">{p ? fmt(p.price) : "…"}</span>
      {p && <span className={`tabular ${up ? "text-bull" : "text-bear"}`}>{up ? "▲" : "▼"} {Math.abs(p.changePct).toFixed(2)}%</span>}
    </span>
  );
}

/** Rotating real-time crypto prices (Binance stream). */
export function PriceTape() {
  const { prices, live } = useLive();
  const row = TAPE.map((s) => <PriceChip key={s} sym={s} p={prices[s]} />);
  return (
    <div className="tape flex items-center gap-2 overflow-hidden border-t px-3 py-1 text-xs" aria-label="Preços ao vivo">
      <span className="flex shrink-0 items-center gap-1.5 font-semibold" title={live ? "Recebendo preços em tempo real" : "Reconectando"}>
        <span className={`size-1.5 rounded-full ${live ? "animate-pulse bg-bull" : "bg-muted-foreground"}`} />{live ? "Ao vivo" : "…"}
      </span>
      <div className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_4%,black_96%,transparent)]">
        <div className="tape-track gap-3" style={{ ["--tape-speed" as string]: "70s" }}><div className="flex gap-3 pr-3">{row}</div><div className="flex gap-3 pr-3" aria-hidden>{row}</div></div>
      </div>
    </div>
  );
}

/** Few important headlines, mixing Brazilian and global sources; refreshes every 5 min. */
export function pickHeadlines(items: NewsItem[], n = 8): NewsItem[] {
  const fresh = [...items].sort((a, b) => +new Date(b.date) - +new Date(a.date));
  const pt = fresh.filter((i) => i.lang === "pt"), en = fresh.filter((i) => i.lang === "en");
  const out: NewsItem[] = []; const seen = new Set<string>();
  for (let k = 0; out.length < n && (k < pt.length || k < en.length); k++) {
    for (const it of [pt[k], en[k]]) if (it && !seen.has(it.source + it.title) && out.length < n) { seen.add(it.source + it.title); out.push(it); }
  }
  return out;
}

export function NewsTape() {
  // Shares the Notícias cache: one request feeds both, and Notícias opens instantly afterwards.
  const { data } = useQuery(newsQuery);
  const items = useMemo(() => pickHeadlines(data?.items ?? []), [data]);
  if (!items.length) return null;
  const row = items.map((it) => (
    <a key={it.link} href={it.link} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-2 hover:text-foreground">
      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold">{it.lang === "pt" ? "BR" : "GLOBAL"}</span>
      <span className="font-semibold text-primary">{it.source}</span>
      <span className="max-w-[46ch] truncate">{it.title}</span>
    </a>
  ));
  return (
    <div className="tape flex items-center gap-2 overflow-hidden border-t px-3 py-1 text-xs text-muted-foreground" aria-label="Manchetes importantes">
      <span className="shrink-0 font-semibold text-foreground">Manchetes</span>
      <div className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_4%,black_96%,transparent)]">
        <div className="tape-track" style={{ ["--tape-speed" as string]: "120s" }}><div className="flex gap-8 pr-8">{row}</div><div className="flex gap-8 pr-8" aria-hidden>{row}</div></div>
      </div>
    </div>
  );
}
