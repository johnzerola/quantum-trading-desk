import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchKlines } from '@/lib/market';
import { simulateHistory } from '@/lib/historical-simulation';
import { useAgentsCtx } from './AgentsProvider';
import { usePrefs } from './PrefsProvider';

const pct = (v: number) => { const r = Math.round(v * 100) / 100; return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(2).replace(".", ",")}%`; };

/** 180 dias reais (candles diários fechados) do par: estratégia do agente vs. segurar o par. Simulação, sem ordens. */
export function AgentStrategyChart({ agentId }: { agentId: string }) {
  const { symbol } = usePrefs();
  const { strategyLibrary, limits } = useAgentsCtx();
  const strategy = strategyLibrary.strategyFor(agentId);
  const q = useQuery({ queryKey: ['agent-strat-candles', symbol], staleTime: 10 * 60_000, queryFn: () => fetchKlines(symbol, '1d', 180) });
  const view = useMemo(() => {
    const c = q.data; if (!c || c.length < 30) return null;
    const r = simulateHistory(c, { symbol, start: 1, end: Number.MAX_SAFE_INTEGER, initial: 10_000, allocationPct: 100, limits, strategy, agentId });
    const t0 = c[0]!.time, t1 = c[c.length - 1]!.time, base = c[0]!.close;
    const price = c.map(k => ({ t: k.time, v: (k.close / base - 1) * 100 }));
    const eq = r.curve.map(p => ({ t: p.time, v: (p.equity / r.initial - 1) * 100 }));
    const all = [...price, ...eq].map(p => p.v); const min = Math.min(...all, 0), max = Math.max(...all, 0);
    const sec = (v: number) => v > 1e11 ? v / 1000 : v;
    const W = 600, H = 200, x = (t: number) => ((sec(t) - t0) / (t1 - t0 || 1)) * W, y = (v: number) => H - 8 - ((v - min) / (max - min || 1)) * (H - 16);
    const priceAt = (t: number) => price.reduce((b, p) => Math.abs(p.t - sec(t)) < Math.abs(b.t - sec(t)) ? p : b, price[0]!).v;
    const path = (pts: { t: number; v: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    return { r, W, H, x, y, priceAt, pricePath: path(price), eqPath: path(eq), hold: price[price.length - 1]!.v, zero: y(0) };
  }, [q.data, symbol, limits, strategy, agentId]);

  return <div className="mt-4 rounded-2xl bg-secondary p-3" aria-label="Gráfico da estratégia do agente">
    <p className="text-xs font-semibold">Estratégia “{strategy.name}” × {symbol} real (180 dias)</p>
    {q.isError ? <p className="mt-2 text-xs text-bear">Não consegui carregar os candles da Binance.</p> : !view ? <p className="mt-2 text-xs text-muted-foreground">Carregando candles reais…</p> : <>
      <svg viewBox={`0 0 ${view.W} ${view.H}`} className="mt-2 h-40 w-full" role="img" aria-label="Preço do par, saldo da estratégia, entradas e saídas">
        <line x1={0} x2={view.W} y1={view.zero} y2={view.zero} className="stroke-border" strokeDasharray="4 4" />
        <path d={view.pricePath} fill="none" strokeWidth={1.5} className="stroke-muted-foreground" />
        <path d={view.eqPath} fill="none" strokeWidth={2.5} className="stroke-primary" />
        {view.r.trades.map(({ operation: o, net }) => <g key={o.id}>
          {o.openedAt && <circle cx={view.x(o.openedAt)} cy={view.y(view.priceAt(o.openedAt))} r={4} className="fill-bull" />}
          {o.closedAt && <rect x={view.x(o.closedAt) - 3.5} y={view.y(view.priceAt(o.closedAt)) - 3.5} width={7} height={7} className={net >= 0 ? 'fill-bull' : 'fill-bear'} />}
        </g>)}
      </svg>
      <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground"><span><span className="text-primary">━</span> saldo da estratégia</span><span>━ preço do par</span><span><span className="text-bull">●</span> entrada</span><span>■ saída (verde lucro, vermelho perda)</span></p>
      <p className="mt-2 grid grid-cols-3 gap-2 text-xs tabular">
        <span>Estratégia <b className={view.r.returnPct >= 0 ? 'text-bull' : 'text-bear'}>{pct(view.r.returnPct)}</b></span>
        <span>Segurar o par <b className={view.hold >= 0 ? 'text-bull' : 'text-bear'}>{pct(view.hold)}</b></span>
        <span>{view.r.trades.length} operações · {view.r.trades.filter(t => t.net > 0).length} lucro</span>
      </p>
      <p className="mt-1 text-[11px] text-muted-foreground">Simulação com taxas e slippage sobre candles diários fechados; resultado passado, sem ordens reais.</p>
    </>}
  </div>;
}
