import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { GitCompareArrows, Play, Square, Trophy, Users } from 'lucide-react';
import { useAgentsCtx } from './AgentsProvider';
import { usePrefs, mask } from './PrefsProvider';
import { Button } from './ui/button';
import { loadHistory } from '@/lib/historical-simulation';
import { TAPE } from '@/lib/live-prices';
import {
  relativeGainPct,
  runStrategyComparison,
  type ComparisonSettings,
  type StrategyComparisonRun,
} from '@/lib/strategy-comparison';
import { strategySummary } from '@/lib/strategies';

const MAX_COMBINATIONS = 30;
const MAX_CHART_LINES = 8;
const SERIES_COLORS = [
  'var(--primary)',
  'var(--info)',
  'var(--agent-reporter)',
  'var(--agent-researcher)',
  'var(--agent-developer)',
  'var(--agent-quant)',
  'var(--agent-risk)',
  'var(--agent-executor)',
];

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const amount = (value: number) => `${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;
const signedAmount = (value: number) => `${value > 0 ? '▲ +' : value < 0 ? '▼ −' : '● '}${amount(Math.abs(value))}`;
const percent = (value: number) => `${value > 0 ? '▲ +' : value < 0 ? '▼ −' : '● '}${Math.abs(value).toFixed(2)}%`;
const tone = (value: number) => value > 0 ? 'text-bull' : value < 0 ? 'text-bear' : 'text-muted-foreground';
const toggleId = (ids: string[], id: string) => ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];

interface CompletedComparison {
  runs: StrategyComparisonRun[];
  settings: ComparisonSettings;
  from: number;
  to: number;
}

export function StrategyComparison() {
  const { agents, limits, strategyLibrary } = useAgentsCtx();
  const { symbol, setSymbol, hideValues } = usePrefs();
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [initial, setInitial] = useState(10_000);
  const [allocation, setAllocation] = useState(10);
  const [selectedAgentIds, setSelectedAgentIds] = useState<string[] | null>(null);
  const [selectedStrategyIds, setSelectedStrategyIds] = useState<string[] | null>(null);
  const [pairedOnly, setPairedOnly] = useState(true);
  const [completed, setCompleted] = useState<CompletedComparison | null>(null);
  const [chartKeys, setChartKeys] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    const today = Date.now();
    setEnd(iso(today));
    setStart(iso(today - 180 * 86_400_000));
    return () => controller.current?.abort();
  }, []);

  const assignedStrategyIds = useMemo(() => {
    const ids = new Set(agents.map(agent => strategyLibrary.strategyFor(agent.id).id));
    return strategyLibrary.strategies.filter(strategy => ids.has(strategy.id)).map(strategy => strategy.id);
  }, [agents, strategyLibrary]);
  const effectiveAgentIds = selectedAgentIds ?? agents.map(agent => agent.id);
  const effectiveStrategyIds = selectedStrategyIds ?? assignedStrategyIds;
  const combinationCount = pairedOnly
    ? agents.filter(agent => effectiveAgentIds.includes(agent.id) && effectiveStrategyIds.includes(strategyLibrary.strategyFor(agent.id).id)).length
    : effectiveAgentIds.length * effectiveStrategyIds.length;

  const preset = (days: number) => {
    const until = end ? Date.parse(`${end}T00:00:00Z`) : Date.now();
    setStart(iso(until - days * 86_400_000));
  };

  const run = async () => {
    const chosenAgents = agents.filter(agent => effectiveAgentIds.includes(agent.id));
    const chosenStrategies = strategyLibrary.strategies.filter(strategy => effectiveStrategyIds.includes(strategy.id));
    const settings: ComparisonSettings = {
      symbol,
      initial,
      allocationPct: allocation,
      start: Date.parse(`${start}T00:00:00Z`),
      end: Date.parse(`${end}T00:00:00Z`),
      limits: { ...limits },
    };
    if (!chosenAgents.length || !chosenStrategies.length) {
      setError('Selecione ao menos um agente e uma estratégia.');
      return;
    }
    if (chosenAgents.length * chosenStrategies.length > MAX_COMBINATIONS) {
      setError(`Escolha até ${MAX_COMBINATIONS} combinações por vez para manter a comparação rápida.`);
      return;
    }
    if (![settings.start, settings.end, initial, allocation].every(Number.isFinite) || settings.start >= settings.end || settings.end > Date.now() || initial <= 0 || allocation <= 0 || allocation > 100) {
      setError('Escolha datas passadas, saldo positivo e exposição de até 100%.');
      return;
    }

    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setError('');
    try {
      const candles = await loadHistory(symbol, settings.start, settings.end, abort.signal);
      if (abort.signal.aborted) return;
      const pairs = pairedOnly
        ? chosenAgents.flatMap(agent => {
            const assigned = chosenStrategies.find(strategy => strategy.id === strategyLibrary.strategyFor(agent.id).id);
            return assigned ? [{ agent, strategy: assigned }] : [];
          })
        : chosenAgents.flatMap(agent => chosenStrategies.map(strategy => ({ agent, strategy })));
      if (!pairs.length) throw new Error('Nenhum par agente/estratégia vinculado foi selecionado.');
      const runs = runStrategyComparison(candles, settings, pairs);
      const first = runs[0];
      if (!first) throw new Error('Nenhuma combinação foi calculada.');
      setCompleted({ runs, settings, from: first.result.from, to: first.result.to });
      setChartKeys([...runs].sort((a, b) => b.result.returnPct - a.result.returnPct).slice(0, MAX_CHART_LINES).map(item => item.key));
    } catch (reason) {
      if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : 'Não foi possível comparar.');
    } finally {
      if (controller.current === abort) {
        setBusy(false);
        controller.current = null;
      }
    }
  };

  const sortedRuns = useMemo(() => [...(completed?.runs ?? [])].sort((a, b) => b.result.returnPct - a.result.returnPct), [completed]);
  const colorByKey = useMemo(() => new Map(sortedRuns.map((run, index) => [run.key, SERIES_COLORS[index % SERIES_COLORS.length]])), [sortedRuns]);
  const chartRuns = sortedRuns.filter(run => chartKeys.includes(run.key));
  const best = sortedRuns[0];
  const average = sortedRuns.length ? sortedRuns.reduce((sum, run) => sum + run.result.returnPct, 0) / sortedRuns.length : 0;

  const toggleChart = (key: string) => {
    if (chartKeys.includes(key)) {
      setChartKeys(chartKeys.filter(item => item !== key));
      return;
    }
    if (chartKeys.length >= MAX_CHART_LINES) {
      setError(`O gráfico mostra até ${MAX_CHART_LINES} linhas. Oculte uma combinação antes de exibir outra.`);
      return;
    }
    setError('');
    setChartKeys([...chartKeys, key]);
  };

  return (
    <div className="space-y-5">
      <section className="panel space-y-5 p-5" aria-label="Configurar comparação">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold"><GitCompareArrows className="size-5 text-primary" />Mesmas condições para todos</h2>
            <p className="mt-1 text-xs text-muted-foreground">SIMULAÇÃO HISTÓRICA · candles diários reais da Binance · saldos independentes · não altera Carteira nem placar.</p>
          </div>
          <Link to="/estrategias" className="text-sm font-medium text-primary underline underline-offset-4">Criar ou vincular estratégias →</Link>
        </div>

        <div className="flex flex-wrap gap-2">
          {[[90, '3 meses'], [180, '6 meses'], [365, '1 ano'], [365 * 3, '3 anos']].map(([days, label]) => (
            <Button key={label} size="sm" variant="outline" disabled={busy} onClick={() => preset(Number(days))}>{label}</Button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <label className="text-xs text-muted-foreground">Ativo
            <select aria-label="Ativo da comparação" disabled={busy} value={symbol} onChange={event => setSymbol(event.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-background px-2 text-foreground">
              {TAPE.map(item => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-xs text-muted-foreground">De (UTC)
            <input aria-label="Início da comparação" type="date" disabled={busy} value={start} onChange={event => setStart(event.target.value)} className="mt-1 h-10 w-full min-w-0 rounded-lg border bg-background px-2 text-foreground" />
          </label>
          <label className="text-xs text-muted-foreground">Até (exclusivo, UTC)
            <input aria-label="Fim da comparação" type="date" disabled={busy} value={end} onChange={event => setEnd(event.target.value)} className="mt-1 h-10 w-full min-w-0 rounded-lg border bg-background px-2 text-foreground" />
          </label>
          <label className="text-xs text-muted-foreground">Saldo inicial por combinação
            <input aria-label="Saldo inicial da comparação" type="number" min={1} disabled={busy} value={initial} onChange={event => setInitial(Number(event.target.value))} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-foreground tabular" />
          </label>
          <label className="col-span-2 text-xs text-muted-foreground lg:col-span-1">Saldo por entrada (%)
            <input aria-label="Exposição da comparação" type="number" min={0.1} max={100} disabled={busy} value={allocation} onChange={event => setAllocation(Number(event.target.value))} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-foreground tabular" />
          </label>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <fieldset className="rounded-2xl bg-muted p-4">
            <legend className="px-1 text-sm font-semibold">Agentes</legend>
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">{effectiveAgentIds.length} selecionados</span>
              <button type="button" className="text-xs font-medium text-primary underline" onClick={() => setSelectedAgentIds(null)}>Todos</button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {agents.map(agent => (
                <label key={agent.id} className="flex items-center gap-2 rounded-xl bg-card px-3 py-2 text-sm">
                  <input type="checkbox" checked={effectiveAgentIds.includes(agent.id)} onChange={() => setSelectedAgentIds(toggleId(effectiveAgentIds, agent.id))} className="size-4 accent-primary" />
                  <span>{agent.emoji} {agent.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="rounded-2xl bg-muted p-4">
            <legend className="px-1 text-sm font-semibold">Estratégias</legend>
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">{effectiveStrategyIds.length} selecionadas</span>
              <div className="flex gap-3">
                <button type="button" className="text-xs font-medium text-primary underline" onClick={() => setSelectedStrategyIds(null)}>Vinculadas</button>
                <button type="button" className="text-xs font-medium text-primary underline" onClick={() => setSelectedStrategyIds(strategyLibrary.strategies.map(strategy => strategy.id))}>Todas</button>
              </div>
            </div>
            <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
              {strategyLibrary.strategies.map(strategy => (
                <label key={strategy.id} className="flex items-start gap-2 rounded-xl bg-card px-3 py-2 text-sm">
                  <input type="checkbox" checked={effectiveStrategyIds.includes(strategy.id)} onChange={() => setSelectedStrategyIds(toggleId(effectiveStrategyIds, strategy.id))} className="mt-0.5 size-4 accent-primary" />
                  <span><span className="block font-medium">{strategy.name}</span><span className="block text-[11px] text-muted-foreground">{strategy.side} · {strategySummary(strategy)}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={busy || !start || !end || !strategyLibrary.hydrated} onClick={() => void run()}><Play className="size-4" />{busy ? 'Calculando com preços reais…' : 'Comparar desempenho'}</Button>
          {busy && <Button variant="outline" onClick={() => { controller.current?.abort(); setBusy(false); }}><Square className="size-4" />Cancelar</Button>}
          <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={pairedOnly} disabled={busy} onChange={event => setPairedOnly(event.target.checked)} className="size-4 accent-primary" />Cada agente só com sua tática vinculada</label>
          <p className="text-xs text-muted-foreground">{combinationCount} combinações · máximo {MAX_COMBINATIONS} · taxa {limits.feePct}% · slippage {limits.slippagePct}% por lado</p>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </section>

      {!completed && !busy && (
        <section className="panel grid min-h-48 place-items-center p-8 text-center">
          <div><Users className="mx-auto size-8 text-primary" /><h2 className="mt-3 font-semibold">Pronto para comparar</h2><p className="mt-1 max-w-lg text-sm text-muted-foreground">Escolha as combinações e execute. Cada uma começa com o mesmo saldo virtual e usa somente preços históricos reais.</p></div>
        </section>
      )}

      {completed && (
        <div className="space-y-5" data-comparison-ready aria-busy={busy}>
          <p className="text-sm text-muted-foreground">
            {completed.settings.symbol} · {iso(completed.from * 1000)} a {iso(completed.to * 1000)} · saldo inicial {mask(hideValues, amount(completed.settings.initial))} por combinação · preços reais
          </p>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Resumo da comparação">
            <article className="panel p-4"><p className="text-xs text-muted-foreground">Combinações</p><p className="mt-2 text-2xl font-bold tabular">{sortedRuns.length}</p><p className="mt-1 text-xs text-muted-foreground">{new Set(sortedRuns.map(run => run.agentId)).size} agentes · {new Set(sortedRuns.map(run => run.strategyId)).size} estratégias</p></article>
            <article className="panel p-4"><p className="flex items-center gap-1 text-xs text-muted-foreground"><Trophy className="size-3.5 text-primary" />Melhor ganho relativo</p>{best && <><p className={`mt-2 text-2xl font-bold tabular ${tone(best.result.returnPct)}`} data-best-gain>{percent(best.result.returnPct)}</p><p className="mt-1 truncate text-xs text-muted-foreground">{best.agentName} · {best.strategyName}</p></>}</article>
            <article className="panel p-4"><p className="text-xs text-muted-foreground">Ganho médio</p><p className={`mt-2 text-2xl font-bold tabular ${tone(average)}`}>{percent(average)}</p><p className="mt-1 text-xs text-muted-foreground">Média simples das combinações</p></article>
            <article className="panel p-4"><p className="text-xs text-muted-foreground">Saldo do líder</p><p className="mt-2 break-words text-xl font-bold tabular">{best ? mask(hideValues, amount(best.result.final)) : '—'}</p><p className="mt-1 text-xs text-muted-foreground">Líquido de taxas e slippage</p></article>
          </section>

          <section className="panel space-y-4 p-4 md:p-5" aria-label="Gráfico de ganho relativo">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><h2 className="text-lg font-semibold">Ganho sobre o saldo inicial</h2><p className="mt-1 text-xs text-muted-foreground">Todas as linhas começam em 0%. Selecione até {MAX_CHART_LINES} combinações na legenda ou na tabela.</p></div>
              <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">{chartRuns.length} linhas visíveis</span>
            </div>
            {chartRuns.length ? <ComparisonChart runs={chartRuns} colors={colorByKey} initial={completed.settings.initial} from={completed.from} to={completed.to} /> : <p className="py-12 text-center text-sm text-muted-foreground">Selecione uma combinação para exibir sua curva.</p>}
            <div className="flex flex-wrap gap-2" aria-label="Legenda do gráfico">
              {sortedRuns.map(run => {
                const visible = chartKeys.includes(run.key);
                return <button key={run.key} type="button" aria-pressed={visible} onClick={() => toggleChart(run.key)} className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-opacity ${visible ? 'bg-card' : 'opacity-45'}`}><span className="size-2.5 rounded-full bg-current" style={{ color: colorByKey.get(run.key) }} /><span>{run.agentName} · {run.strategyName}</span></button>;
              })}
            </div>
          </section>

          <section className="panel overflow-hidden" aria-label="Ranking de agentes por estratégia">
            <div className="p-5 pb-3"><h2 className="text-lg font-semibold">Saldo de cada agente por estratégia</h2><p className="mt-1 text-xs text-muted-foreground">Ordenado pelo ganho relativo. Resultados históricos não garantem retorno futuro.</p></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="text-xs text-muted-foreground"><tr><th className="px-5 py-3"># / Agente</th><th className="px-3 py-3">Estratégia</th><th className="px-3 py-3 text-right">Saldo final</th><th className="px-3 py-3 text-right">Resultado líquido</th><th className="px-3 py-3 text-right">Ganho sobre inicial</th><th className="px-3 py-3 text-right">Operações</th><th className="px-3 py-3 text-right">Maior queda</th><th className="px-5 py-3 text-right">Gráfico</th></tr></thead>
                <tbody>{sortedRuns.map((run, index) => (
                  <tr key={run.key} className="border-t" data-comparison-row data-agent-id={run.agentId} data-strategy-id={run.strategyId}>
                    <td className="px-5 py-4"><div className="flex items-center gap-2"><span className="w-5 text-xs text-muted-foreground tabular">{index + 1}</span><span className="font-medium">{run.agentName}</span>{index === 0 && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">Melhor</span>}</div></td>
                    <td className="px-3 py-4"><span className="font-medium">{run.strategyName}</span><p className="mt-0.5 text-xs text-muted-foreground">{run.strategy.side} · {strategySummary(run.strategy)}</p></td>
                    <td className="px-3 py-4 text-right font-semibold tabular" data-final-balance>{mask(hideValues, amount(run.result.final))}</td>
                    <td className={`px-3 py-4 text-right font-semibold tabular ${tone(run.result.final - run.result.initial)}`}>{mask(hideValues, signedAmount(run.result.final - run.result.initial))}</td>
                    <td className={`px-3 py-4 text-right font-bold tabular ${tone(run.result.returnPct)}`} data-relative-gain>{percent(run.result.returnPct)}</td>
                    <td className="px-3 py-4 text-right tabular">{run.result.trades.length}<p className="text-xs text-muted-foreground">{run.result.blocked} bloqueadas</p></td>
                    <td className="px-3 py-4 text-right text-bear tabular">−{run.result.maxDrawdownPct.toFixed(2)}%</td>
                    <td className="px-5 py-4 text-right"><Button size="sm" variant="ghost" aria-pressed={chartKeys.includes(run.key)} onClick={() => toggleChart(run.key)}>{chartKeys.includes(run.key) ? 'Ocultar' : 'Exibir'}</Button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </section>
          <p className="text-xs text-muted-foreground">O candle fechado decide e a abertura seguinte executa. Stop e meta incluem custos; em ambiguidade intraday, o stop tem prioridade conservadora. Nenhuma operação desta tela é enviada à Carteira ou ao backend.</p>
        </div>
      )}
    </div>
  );
}

function ComparisonChart({ runs, colors, initial, from, to }: { runs: StrategyComparisonRun[]; colors: Map<string, string>; initial: number; from: number; to: number }) {
  const width = 1000, height = 330, left = 68, right = 24, top = 20, bottom = 48;
  const values = runs.flatMap(run => run.result.curve.map(point => relativeGainPct(point.equity, initial)));
  let min = Math.min(0, ...values), max = Math.max(0, ...values);
  const padding = Math.max(0.5, (max - min) * 0.08);
  min -= padding;
  max += padding;
  const x = (time: number) => left + (time - from) / Math.max(1, to - from) * (width - left - right);
  const y = (value: number) => top + (max - value) / Math.max(0.01, max - min) * (height - top - bottom);
  const ticks = Array.from({ length: 5 }, (_, index) => max - (max - min) * index / 4);
  const dates = [from, from + (to - from) / 2, to];

  return (
    <div className="overflow-x-auto rounded-2xl bg-background">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[320px] w-full min-w-[720px]" role="img" aria-label="Curvas de ganho ou perda percentual sobre o saldo inicial">
        {ticks.map((tick, index) => <g key={index}><line x1={left} y1={y(tick)} x2={width - right} y2={y(tick)} className={Math.abs(tick) < (max - min) / 100 ? 'stroke-muted-foreground' : 'stroke-border'} strokeDasharray={Math.abs(tick) < (max - min) / 100 ? '5 5' : undefined} /><text x={left - 10} y={y(tick) + 4} textAnchor="end" className="fill-muted-foreground text-xs tabular">{tick.toFixed(1)}%</text></g>)}
        {runs.map(run => {
          const points = run.result.curve.map(point => `${x(point.time)},${y(relativeGainPct(point.equity, initial))}`).join(' ');
          const last = run.result.curve.at(-1);
          return <g key={run.key} style={{ color: colors.get(run.key) }}><polyline points={points} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />{last && <circle cx={x(last.time)} cy={y(relativeGainPct(last.equity, initial))} r="4" fill="currentColor" />}</g>;
        })}
        {dates.map((date, index) => <text key={date} x={x(date)} y={height - 16} textAnchor={index === 0 ? 'start' : index === dates.length - 1 ? 'end' : 'middle'} className="fill-muted-foreground text-xs">{iso(date * 1000)}</text>)}
      </svg>
    </div>
  );
}
