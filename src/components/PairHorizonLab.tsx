import { useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { FlaskConical, LoaderCircle, Play } from 'lucide-react';
import { generateCryptoStrategy } from '@/lib/strategy-generation.functions';
import { newsQuery } from '@/lib/news-query';
import { prepareStrategyContext } from '@/lib/strategy-context';
import { PLAYBOOKS } from '@/lib/agent-playbooks';
import { TRADING_KNOWLEDGE } from '@/lib/trading-knowledge';
import { strategyFromAi } from '@/lib/strategies';
import { loadHistory } from '@/lib/historical-simulation';
import type { Candle } from '@/lib/market';
import { fitStyle, HORIZON_MONTHS, LAB_PAIRS, monthlyBalances, runHorizonGrid, STYLE_BRIEF, type LabEntry, type LabRun, type TradeStyle } from '@/lib/pair-horizon';
import { useAgentsCtx } from './AgentsProvider';
import { usePrefs, mask } from './PrefsProvider';
import { Button } from './ui/button';

const usd = (v: number) => `${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;
const pct = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}%`;
const tone = (v: number) => v > 0.005 ? 'text-bull' : v < -0.005 ? 'text-bear' : 'text-muted-foreground';
const COMBOS: { symbol: string; style: TradeStyle }[] = LAB_PAIRS.flatMap(symbol => (['day', 'swing'] as const).map(style => ({ symbol, style })));

export function PairHorizonLab() {
  const queryClient = useQueryClient();
  const { agents, limits, strategyLibrary } = useAgentsCtx();
  const { hideValues } = usePrefs();
  const [entries, setEntries] = useState<LabEntry[]>([]);
  const [runs, setRuns] = useState<LabRun[]>([]);
  const [phase, setPhase] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const candles = useRef<Record<string, Candle[]>>({});

  const generate = async () => {
    setError(''); setRuns([]); const made: LabEntry[] = [];
    try {
      const news = await queryClient.ensureQueryData(newsQuery).catch(() => null);
      for (const [index, combo] of COMBOS.entries()) {
        const agent = agents[index]; if (!agent) break;
        setPhase(`IA ${index + 1}/${COMBOS.length}: ${combo.style === 'day' ? 'day trade' : 'swing trade'} ${combo.symbol} → ${agent.name}`);
        const context = await prepareStrategyContext({ symbol: combo.symbol, feePct: limits.feePct, slippagePct: limits.slippagePct, news: news?.items ?? [] });
        const source = PLAYBOOKS.find(p => p.agentId === agent.id)?.source;
        const k = TRADING_KNOWLEDGE.find(e => e.id === source) ?? TRADING_KNOWLEDGE[0];
        if (!k) continue;
        const response = await generateCryptoStrategy({ data: { ...context, brief: { agentName: agent.name, book: k.book, author: k.author, rule: k.rule, focus: `${STYLE_BRIEF[combo.style]} Par: ${combo.symbol}. ${k.idea}`.slice(0, 500) } } });
        if (response.error || !response.strategy) { setError(`${agent.name}: ${response.error ?? 'sem estratégia'}`); continue; }
        const base = strategyFromAi(response.strategy, `ai-${combo.style}-${combo.symbol}-${agent.id}`);
        const strategy = fitStyle({ ...base, name: `${combo.style === 'day' ? 'Day' : 'Swing'} ${combo.symbol.replace('USDT', '')} · ${base.name}`.slice(0, 60) }, combo.style);
        strategyLibrary.upsert(strategy);
        strategyLibrary.assignMany([agent.id], strategy.id);
        made.push({ agentId: agent.id, agentName: agent.name, ...combo, strategy });
        setEntries([...made]);
      }
      setPhase(`${made.length} táticas aplicadas. Automação não foi ligada.`);
      if (made.length) await compare(made);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Falha ao gerar.'); setPhase(''); }
  };

  const compare = async (list = entries) => {
    setError('');
    try {
      const end = Date.now(), start = end - 12 * 30 * 86_400_000;
      for (const symbol of new Set(list.map(e => e.symbol))) {
        if (!candles.current[symbol]) { setPhase(`Baixando 12 meses de candles diários reais de ${symbol}…`); candles.current[symbol] = await loadHistory(symbol, start, end, new AbortController().signal); }
      }
      setPhase('Simulando 1, 3, 6 e 12 meses…');
      const result = runHorizonGrid(candles.current, list, { end, initial: 10_000, allocationPct: 10, limits });
      setRuns(result); setSelected(result[0] ? `${result[0].agentId}:12` : '');
      setPhase(`Comparação concluída: ${result.length} simulações com preços reais e saldo virtual.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Falha na comparação.'); setPhase(''); }
  };

  const byPair = useMemo(() => LAB_PAIRS.map(symbol => {
    const r = runs.filter(x => x.symbol === symbol && x.months === 12);
    return { symbol, avg: r.length ? r.reduce((s, x) => s + x.result.returnPct, 0) / r.length : null };
  }), [runs]);
  const best = byPair.filter(p => p.avg !== null).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))[0];
  const chosen = runs.find(r => `${r.agentId}:${r.months}` === selected);
  const busy = Boolean(phase) && !phase.startsWith('Comparação concluída') && !phase.includes('aplicadas');

  return <section className="panel space-y-4 p-5" aria-label="Laboratório por par e horizonte">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-lg font-semibold"><FlaskConical className="size-5 text-primary" />BTC × ETH × BNB · day trade × swing</h2>
        <p className="mt-1 max-w-3xl text-xs text-muted-foreground">A IA cria 6 táticas (3 pares × 2 estilos) e aplica uma a cada agente. Depois cada uma roda isolada no seu par em 1, 3, 6 e 12 meses de candles diários reais, com 10.000 USDT virtuais, taxas e slippage. Resultado passado não garante lucro.</p></div>
      <div className="flex gap-2"><Button disabled={busy} onClick={() => void generate()}>{busy ? <LoaderCircle className="animate-spin" /> : <FlaskConical />}Gerar e aplicar 6 táticas</Button>{entries.length > 0 && <Button variant="outline" disabled={busy} onClick={() => void compare()}><Play />Recomparar</Button>}</div>
    </div>
    {phase && <p role="status" className="text-xs text-muted-foreground">{phase}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {runs.length > 0 && <>
      <div className="grid gap-3 sm:grid-cols-3">{byPair.map(p => <div key={p.symbol} className={`rounded-2xl bg-secondary p-4 ${best?.symbol === p.symbol ? 'ring-2 ring-primary' : ''}`}><p className="text-xs text-muted-foreground">{p.symbol} · média 12 meses</p><p className={`mt-1 text-xl font-semibold tabular ${tone(p.avg ?? 0)}`}>{p.avg === null ? '—' : pct(p.avg)}</p>{best?.symbol === p.symbol && <p className="text-xs text-primary">Melhor par no teste</p>}</div>)}</div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm" data-lab-table><thead className="text-xs text-muted-foreground"><tr><th className="py-2 pr-3">Agente · tática</th>{HORIZON_MONTHS.map(m => <th key={m} className="px-2">{m} {m === 1 ? 'mês' : 'meses'}</th>)}</tr></thead><tbody>{entries.map(e => <tr key={e.agentId} className="border-t"><td className="py-2 pr-3"><p className="font-medium">{e.agentName}</p><p className="text-xs text-muted-foreground">{e.symbol} · {e.style === 'day' ? 'Day' : 'Swing'} · stop {e.strategy.stopLossPct}% · meta {e.strategy.takeProfitPct}% · {e.strategy.maxMinutes} min</p></td>{HORIZON_MONTHS.map(m => { const r = runs.find(x => x.agentId === e.agentId && x.months === m); return <td key={m} className="px-2"><button type="button" className={`tabular text-left ${r ? tone(r.result.returnPct) : ''} ${selected === `${e.agentId}:${m}` ? 'underline' : ''}`} onClick={() => setSelected(`${e.agentId}:${m}`)}>{r ? <>{pct(r.result.returnPct)}<span className="block text-xs text-muted-foreground">{r.result.trades.length} trades</span></> : '—'}</button></td>; })}</tr>)}</tbody></table></div>
      {chosen && <div className="rounded-2xl bg-secondary p-4"><p className="text-sm font-semibold">Saldo acumulado por mês · {chosen.agentName} · {chosen.symbol} · {chosen.months} meses</p><ul className="mt-2 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">{monthlyBalances(chosen.result.curve, chosen.result.initial).map(m => <li key={m.month} className="rounded-xl bg-background p-2 text-xs"><p className="text-muted-foreground">{m.month}</p><p className="font-semibold tabular">{mask(hideValues, usd(m.balance))}</p><p className={`tabular ${tone(m.changePct)}`}>{pct(m.changePct)}</p></li>)}</ul></div>}
    </>}
  </section>;
}
