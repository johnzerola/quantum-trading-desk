import { useEffect, useRef, useState } from "react";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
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

  useEffect(() => {
    if (!ref.current) return;
    setLast(null); setError(null); setLive(false);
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
    fetchKlines(symbol, interval)
      .then((data) => {
        if (cancelled) return;
        candles.setData(data.map((c) => ({ ...c, time: c.time as UTCTimestamp })));
        vol.setData(data.map((c) => ({ time: c.time as UTCTimestamp, value: c.volume, color: c.close >= c.open ? bull + "" : bear })));
        setLast(data[data.length - 1]?.close ?? null);
        ws = new WebSocket(klineStream(symbol, interval));
        ws.onopen = () => { if (!cancelled) setLive(true); };
        ws.onclose = () => { if (!cancelled) setLive(false); };
        ws.onerror = () => { if (!cancelled) setLive(false); };
        ws.onmessage = (m) => {
          const k = JSON.parse(m.data).k;
          const t = Math.floor(k.t / 1000) as UTCTimestamp;
          candles.update({ time: t, open: +k.o, high: +k.h, low: +k.l, close: +k.c });
          vol.update({ time: t, value: +k.v, color: +k.c >= +k.o ? bull : bear });
          setLast(+k.c);
        };
      })
      .catch((e) => { if (!cancelled) setError(e.message); });

    cleanup = () => {
      cancelled = true;
      ws?.close();
      chart.remove();
    };
    }).catch((e) => { if (!dead) setError(e instanceof Error ? e.message : "Falha ao carregar gráfico"); });
    return () => { dead = true; cleanup(); };
  }, [symbol, interval, height]);

  return (
    <div className="relative">
      <div className="absolute left-3 top-2 z-10 font-mono text-sm">
        <span className="text-muted-foreground">{symbol}</span> <span className="text-foreground">{last ? fmt(last) : "…"}</span>
        <span title={live ? "Binance ao vivo" : "Sem conexão ao vivo"} className={`ml-2 inline-block h-1.5 w-1.5 rounded-full ${live ? "animate-pulse bg-bull" : "bg-muted-foreground"}`} />
      </div>
      {error && <p role="alert" className="pt-10 text-sm text-destructive">{error}</p>}
      <div ref={ref} style={{ height }} />
    </div>
  );
}
