import { useEffect, useRef } from 'react';
import type { IChartApi, ISeriesApi, UTCTimestamp } from 'lightweight-charts';
import type { Operation } from '@/lib/agents';
import { fetchKlines, fmt } from '@/lib/market';
import { marketForNetPct } from '@/lib/historical-simulation';
import { netPnlOf } from '@/lib/trading';
import { mask, usePrefs } from './PrefsProvider';
import { money } from './OperationLedger';

function color(name: string) {
  const el = document.createElement('div'); el.style.color = `var(${name})`; document.body.appendChild(el);
  const c = getComputedStyle(el).color; el.remove();
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const ctx = cv.getContext('2d');
  if (!ctx) return '#888'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data; return `rgb(${r}, ${g}, ${b})`;
}

/** Stop and target prices include fees and slippage, matching how positions are closed. */
export function positionLevels(op: Operation) {
  return { stop: op.stopLossPct ? marketForNetPct(op, -op.stopLossPct) : null, target: op.takeProfitPct ? marketForNetPct(op, op.takeProfitPct) : null };
}

function PositionChart({ op, mark, name }: { op: Operation; mark: number | undefined; name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const series = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const lastBar = useRef<{ time: UTCTimestamp; open: number; high: number; low: number; close: number } | null>(null);
  const { hideValues } = usePrefs();
  const { stop, target } = positionLevels(op);

  useEffect(() => {
    let chart: IChartApi | null = null, dead = false;
    void import('lightweight-charts').then(async ({ createChart, LineStyle }) => {
      if (dead || !ref.current) return;
      const bull = color('--bull'), bear = color('--bear'), fg = color('--muted-foreground'), border = color('--border'), primary = color('--primary');
      chart = createChart(ref.current, { height: 220, autoSize: true, layout: { background: { color: 'transparent' }, textColor: fg }, grid: { vertLines: { color: border }, horzLines: { color: border } }, timeScale: { timeVisible: true, borderColor: border } });
      const s = chart.addCandlestickSeries({ upColor: bull, downColor: bear, borderUpColor: bull, borderDownColor: bear, wickUpColor: bull, wickDownColor: bear,
        autoscaleInfoProvider: (original: () => { priceRange: { minValue: number; maxValue: number } } | null) => { const r = original(); if (!r) return r; const levels = [op.entry, stop, target].filter((v): v is number => v !== null); return { ...r, priceRange: { minValue: Math.min(r.priceRange.minValue, ...levels), maxValue: Math.max(r.priceRange.maxValue, ...levels) } }; } });
      s.createPriceLine({ price: op.entry, color: primary, lineWidth: 2, lineStyle: LineStyle.Solid, axisLabelVisible: true, title: 'Entrada' });
      if (stop) s.createPriceLine({ price: stop, color: bear, lineWidth: 2, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: 'Stop-loss' });
      if (target) s.createPriceLine({ price: target, color: bull, lineWidth: 2, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: 'Take-profit' });
      const data = await fetchKlines(op.symbol, '1m', 180).catch(() => []);
      if (dead) return;
      const bars = data.map(c => ({ time: c.time as UTCTimestamp, open: c.open, high: c.high, low: c.low, close: c.close }));
      s.setData(bars); lastBar.current = bars.at(-1) ?? null; series.current = s;
    });
    return () => { dead = true; series.current = null; chart?.remove(); };
  }, [op.id, op.symbol, op.entry, stop, target]);

  useEffect(() => {
    const bar = lastBar.current; if (!mark || !bar || !series.current) return;
    const minute = (Math.floor(Date.now() / 60_000) * 60) as UTCTimestamp;
    const next = minute > bar.time ? { time: minute, open: bar.close, high: mark, low: mark, close: mark } : { ...bar, high: Math.max(bar.high, mark), low: Math.min(bar.low, mark), close: mark };
    lastBar.current = next; series.current.update(next);
  }, [mark]);

  const pnl = netPnlOf(op, mark);
  return <div className="rounded-2xl bg-secondary p-3" data-position-chart={op.id}>
    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs"><p className="text-sm font-semibold">{name} · {op.symbol} · {op.side}</p><p className={`font-semibold tabular ${pnl === null ? '' : pnl >= 0 ? 'text-bull' : 'text-bear'}`}>{pnl === null ? '…' : mask(hideValues, money(pnl))}</p></div>
    <p className="text-xs text-muted-foreground tabular">Entrada {fmt(op.entry)} · stop {stop ? fmt(stop) : '—'} · meta {target ? fmt(target) : '—'} · atual {mark ? fmt(mark) : '…'}</p>
    <div ref={ref} className="mt-2 h-[220px]" />
  </div>;
}

export function OpenPositionCharts({ positions, marks, names }: { positions: Operation[]; marks: Record<string, number>; names: Record<string, string> }) {
  if (!positions.length) return null;
  return <section className="panel space-y-3 p-5" aria-label="Gráficos das posições abertas">
    <div><h2 className="text-lg font-semibold">Posições abertas no gráfico · SIMULADO</h2><p className="text-xs text-muted-foreground">Candles reais de 1 minuto da Binance com linhas de entrada, stop-loss e take-profit (já com taxas e slippage). Saldo virtual do Banco; nenhuma ordem real.</p></div>
    <div className="grid gap-3 lg:grid-cols-2">{positions.map(op => <PositionChart key={op.id} op={op} mark={marks[op.symbol]} name={names[op.agentId] ?? op.agentId} />)}</div>
  </section>;
}
