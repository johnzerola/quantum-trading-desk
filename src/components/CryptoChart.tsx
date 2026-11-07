import { useEffect, useRef, useState } from "react";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import { useInViewOnce } from "@/hooks/use-in-view";
import { fetchKlines, klineStream, fmt, type Interval } from "@/lib/market";

function cssVar(name: string) {
  const el = document.createElement("div");
  el.style.color = `var(${name})`;
  document.body.appendChild(el);
  const c = getComputedStyle(el).color;
  el.remove();
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1;
  const ctx = cv.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível");
  ctx.fillStyle = c;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
}

export function CryptoChart({ symbol, interval, height = 420 }: { symbol: string; interval: Interval; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [last, setLast] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [wrapRef, visible] = useInViewOnce<HTMLDivElement>();

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  useEffect(() => {
    if (!visible || !ref.current) return;
    setLast(null); setError(null); setLive(false); setUpdatedAt(null);
    let cleanup = () => {};
    let dead = false;
    import("lightweight-charts").then(({ createChart }) => {
    if (dead || !ref.current) return;
    const bull = cssVar("--bull"), bear = cssVar("--bear"), fg = cssVar("--muted-foreground"), border = cssVar("--border");
    const chart: IChartApi = createChart(ref.current, {
      height,
      autoSize: true,
      layout: { background: { color: "transparent" }, textColor: fg, fontFamily: "JetBrains Mono" },
      grid: { vertLines: { color: border }, horzLines: { color: border } },
      timeScale: { timeVisible: true, borderColor: border },
      rightPriceScale: { borderColor: border },
    });
    const candles: ISeriesApi<"Candlestick"> = chart.addCandlestickSeries({
      upColor: bull, downColor: bear, borderUpColor: bull, borderDownColor: bear, wickUpColor: bull, wickDownColor: bear,
    });
    const vol = chart.addHistogramSeries({ priceScaleId: "", priceFormat: { type: "volume" } });
    vol.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });

    let ws: WebSocket | null = null;
    let cancelled = false;
    let stopExtra = () => {};
    fetchKlines(symbol, interval)
      .then((data) => {
        if (cancelled) return;
        candles.setData(data.map((c) => ({ ...c, time: c.time as UTCTimestamp })));
        vol.setData(data.map((c) => ({ time: c.time as UTCTimestamp, value: c.volume, color: c.close >= c.open ? bull + "" : bear })));
        setLast(data[data.length - 1]?.close ?? null);
        setUpdatedAt(Date.now());
        // Current candle, updated by every trade tick and corrected by kline frames.
        const lastC = data[data.length - 1];
        let cur = lastC ? { time: lastC.time as UTCTimestamp, open: lastC.open, high: lastC.high, low: lastC.low, close: lastC.close } : null;
        let frame = 0;
        const flush = () => {
          frame = 0;
          if (!cur || cancelled) return;
          candles.update(cur);
          setLast(cur.close);
          setUpdatedAt(Date.now());
          setLive(true);
        };
        const schedule = () => { if (!frame) frame = requestAnimationFrame(flush); };
        let retry = 0;
        const connect = () => {
          if (cancelled) return;
          ws = new WebSocket(klineStream(symbol, interval));
          ws.onopen = () => { retry = 0; };
          ws.onerror = () => ws?.close();
          ws.onclose = () => {
            if (cancelled) return;
            setLive(false);
            setTimeout(connect, Math.min(10000, 1000 * 2 ** retry++));
          };
          ws.onmessage = (m) => {
            const { stream, data: d } = JSON.parse(m.data);
            if (stream.endsWith("@aggTrade")) {
              const p = +d.p;
              if (cur) { cur.close = p; cur.high = Math.max(cur.high, p); cur.low = Math.min(cur.low, p); }
              schedule();
              return;
            }
            const k = d.k;
            const t = Math.floor(k.t / 1000) as UTCTimestamp;
            cur = { time: t, open: +k.o, high: +k.h, low: +k.l, close: +k.c };
            vol.update({ time: t, value: +k.v, color: +k.c >= +k.o ? bull : bear });
            schedule();
          };
        };
        const onVis = () => { if (!document.hidden && ws && ws.readyState > 1) connect(); };
        document.addEventListener("visibilitychange", onVis);
        connect();
        stopExtra = () => { cancelAnimationFrame(frame); document.removeEventListener("visibilitychange", onVis); };
      })
      .catch((e) => { if (!cancelled) setError(e.message); });

    cleanup = () => {
      cancelled = true;
      stopExtra();
      ws?.close();
      chart.remove();
    };
    }).catch((e) => { if (!dead) setError(e instanceof Error ? e.message : "Falha ao carregar gráfico"); });
    return () => { dead = true; cleanup(); };
  }, [symbol, interval, height, visible]);

  const age = updatedAt ? Math.max(0, Math.round((now - updatedAt) / 1000)) : null;
  // Stale while reconnecting or silent for 15s; cleared only by a fresh market frame.
  const stale = updatedAt !== null && age !== null && (!live || age >= 15);
  const status = !updatedAt ? "Conectando…" : !live ? "Reconectando… último preço desatualizado" : stale ? "Preço desatualizado" : "Ao vivo";
  const dot = stale ? "bg-destructive" : live ? "animate-pulse bg-bull" : "bg-muted-foreground";
  const time = updatedAt ? new Date(updatedAt).toLocaleTimeString("pt-BR") : "—";

  return (
    <div ref={wrapRef} className="relative">
      <div className="absolute left-3 top-2 z-10 flex flex-wrap items-center gap-2 font-mono text-sm">
        <span><span className="text-muted-foreground">{symbol}</span> <span data-price className={stale ? "text-muted-foreground line-through decoration-destructive/60" : "text-foreground"}>{last ? fmt(last) : "…"}</span></span>
        <span role="status" aria-live="polite" data-stale={stale} className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-sans text-[11px] ${stale ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-border bg-card/80 text-muted-foreground"}`}>
          <span className={`inline-block h-1.5 w-1.5 rounded-full ${dot}`} />
          {status} · {time}{stale && age !== null ? ` (há ${age}s)` : ""}
        </span>
      </div>
      {error && <p role="alert" className="pt-10 text-sm text-destructive">{error}</p>}
      <div ref={ref} style={{ height }} />
    </div>
  );
}
