import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDownRight, ArrowUpRight, BrainCircuit, ExternalLink, Newspaper, ShieldAlert } from 'lucide-react';
import { analyzeCrypto } from '@/lib/analysis.functions';
import { buildAnalysisContext, closedCandles, type AiAnalysis, type AnalysisContext } from '@/lib/analysis';
import { fetchKlines, type Interval } from '@/lib/market';
import { bootstrapBatch, estimateParams, MONTE_CARLO_PATHS, summarize } from '@/lib/montecarlo';
import { newsQuery } from '@/lib/news-query';
import { netPnlOf } from '@/lib/trading';
import { useAgentsCtx } from './AgentsProvider';
import { Button } from './ui/button';

const signalLabel = { LONG: '▲ Entrada LONG', SHORT: '▼ Entrada SHORT', WAIT: '○ Aguardar' } as const;
const exitLabel = { CLOSE: '▼ Sinal de saída', HOLD: '● Manter posição', WAIT: '○ Sem saída indicada' } as const;

export function CryptoAnalysisPanel({ symbol, interval }: { symbol: string; interval: Interval }) {
  const queryClient = useQueryClient();
  const { agents, operations, limits, bot, closeOperation } = useAgentsCtx();
  const [agentId, setAgentId] = useState('exec');
  const [notional, setNotional] = useState(100);
  const [analysis, setAnalysis] = useState<AiAnalysis | null>(null);
  const [context, setContext] = useState<AnalysisContext | null>(null);
  const [phase, setPhase] = useState('');
  const [error, setError] = useState('');
  const [newsWarning, setNewsWarning] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const position = operations.find(o => o.simulated && o.agentId === agentId && o.status === 'open');
  const busy = Boolean(phase) || bot.busyFor(agentId);

  useEffect(() => { setAnalysis(null); setContext(null); setError(''); setActionMessage(''); }, [symbol, interval, agentId]);

  const run = async () => {
    setPhase('Carregando candles reais e notícias…'); setError(''); setAnalysis(null); setContext(null); setNewsWarning(''); setActionMessage('');
    try {
      const [rawCandles, news] = await Promise.all([
        fetchKlines(symbol, interval, 500),
        queryClient.ensureQueryData(newsQuery).catch(() => null),
      ]);
      if (!news) setNewsWarning('Notícias indisponíveis: a IA recebeu apenas dados de mercado e validação.');
      const candles = closedCandles(rawCandles, interval);
      setPhase('Calculando indicadores e 10.000 cenários…');
      const { last, returns } = estimateParams(candles);
      const finals: number[] = [];
      for (let done = 0; done < MONTE_CARLO_PATHS; done += 250) {
        for (const path of bootstrapBatch(last, returns, 24, 250)) { const value = path.at(-1); if (value !== undefined) finals.push(value); }
        await new Promise(resolve => setTimeout(resolve, 0));
      }
      const mc = summarize(finals, last);
      const currentPosition = operations.find(o => o.simulated && o.agentId === agentId && o.status === 'open');
      const pnl = currentPosition ? netPnlOf(currentPosition, last) : null;
      const input = buildAnalysisContext({
        candles, symbol, interval,
        monteCarlo: { paths: MONTE_CARLO_PATHS, horizon: 24, probUp: mc.probUp, var95: Math.max(0, mc.var95), p5: mc.p5, p50: mc.p50, p95: mc.p95 },
        news: news?.items ?? [],
        position: currentPosition && pnl !== null ? { side: currentPosition.side, entry: currentPosition.entry, pnlPct: pnl / (currentPosition.entry * currentPosition.quantity) * 100 } : null,
        feePct: limits.feePct, slippagePct: limits.slippagePct,
      });
      setContext(input);
      setPhase('IA cruzando mercado, Monte Carlo, estratégias e notícias…');
      const response = await analyzeCrypto({ data: input });
      if (response.error || !response.analysis) { setError(response.error ?? 'Análise indisponível.'); return; }
      setAnalysis(response.analysis);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível analisar agora.');
    } finally { setPhase(''); }
  };

  const enter = async () => {
    if (!analysis || analysis.entry === 'WAIT') return;
    setActionMessage('Consultando preço real para a entrada virtual…');
    await bot.enterFor(agentId, analysis.entry, { notional, stopLossPct: analysis.stopLossPct, takeProfitPct: analysis.takeProfitPct, maxMinutes: 60 });
    setActionMessage('Pedido virtual processado; confira a posição e o histórico do agente.');
  };
  const exit = async () => {
    if (!position) return;
    setActionMessage('Consultando preço real para a saída virtual…');
    try { await closeOperation(position.id, undefined, 'Saída após sinal de IA · SIMULADO'); setActionMessage('Saída virtual registrada; confira o resultado líquido.'); }
    catch (reason) { setActionMessage(reason instanceof Error ? reason.message : 'Falha na saída; posição mantida.'); }
  };

  return <section className="panel space-y-4 p-5" aria-label="Análise de criptomoedas com IA">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="flex items-center gap-2 font-semibold"><BrainCircuit className="size-5 text-primary" />Análise IA · {symbol.replace('USDT', '')}/USDT</h2><p className="mt-1 max-w-3xl text-xs text-muted-foreground">Sob demanda · candles fechados da Binance + Monte Carlo bootstrap (10.000) + 20 candidatas com validação + notícias recuperadas com fonte e horário.</p></div>
      <Button onClick={() => void run()} disabled={busy}>{phase || 'Gerar sinais com IA'}</Button>
    </div>
    <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-xs text-muted-foreground">Agente para aplicar manualmente<select aria-label="Agente da análise IA" value={agentId} disabled={busy} onChange={event => setAgentId(event.target.value)} className="h-10 w-full rounded-xl border bg-background px-3 text-sm text-foreground">{agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}</select></label><label className="space-y-1 text-xs text-muted-foreground">Entrada virtual (USDT)<input aria-label="Valor da análise virtual" type="number" min={1} max={limits.maxOrderUsd} value={notional} disabled={busy} onChange={event => setNotional(Number(event.target.value))} className="h-10 w-full rounded-xl border bg-background px-3 text-sm text-foreground tabular" /></label></div>
    {phase && <p role="status" className="text-sm text-primary">{phase}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {newsWarning && <p role="status" className="text-xs text-muted-foreground">{newsWarning}</p>}
    {context && <div className="grid grid-cols-2 gap-3 md:grid-cols-4" data-analysis-context>{[['RSI 14', context.indicators.rsi14.toFixed(1)], ['ATR', `${context.indicators.atrPct.toFixed(2)}%`], ['P(alta) · MC', `${(context.monteCarlo.probUp * 100).toFixed(1)}%`], ['VaR 95% · MC', `${(context.monteCarlo.var95 * 100).toFixed(2)}%`]].map(([label, value]) => <div key={label} className="rounded-2xl bg-muted p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-semibold tabular">{value}</p></div>)}</div>}
    {analysis && context && <div className="space-y-4 border-t pt-4" data-ai-analysis>
      <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-2xl bg-secondary p-4"><p className="text-xs text-muted-foreground">Entrada sugerida para simulação</p><p className="mt-1 text-lg font-semibold">{signalLabel[analysis.entry]}</p></div><div className="rounded-2xl bg-secondary p-4"><p className="text-xs text-muted-foreground">Saída · confiança declarada {Math.round(analysis.confidence * 100)}%</p><p className="mt-1 text-lg font-semibold">{exitLabel[analysis.exit]}</p></div></div>
      <p className="text-sm leading-relaxed">{analysis.summary}</p>
      <div className="grid gap-3 sm:grid-cols-2"><p className="rounded-xl bg-muted p-3 text-sm"><span className="font-semibold">Stop-loss:</span> {analysis.stopLossPct}% líquido</p><p className="rounded-xl bg-muted p-3 text-sm"><span className="font-semibold">Take-profit:</span> {analysis.takeProfitPct}% líquido</p></div>
      <p className="text-sm"><span className="font-semibold">Invalidação:</span> {analysis.invalidation}</p>
      {analysis.riskNotes.length > 0 && <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3"><p className="flex items-center gap-2 text-sm font-semibold"><ShieldAlert className="size-4 text-destructive" />Riscos</p><ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted-foreground">{analysis.riskNotes.map(note => <li key={note}>{note}</li>)}</ul></div>}
      <div><p className="text-xs font-semibold">Evidências citadas pela IA</p><ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-muted-foreground">{analysis.evidence.map(item => <li key={item}>{item}</li>)}</ul></div>
      {analysis.entry !== 'WAIT' && <Button variant="outline" disabled={busy || Boolean(position) || limits.killSwitch || !(notional > 0)} onClick={() => void enter()}>{analysis.entry === 'LONG' ? <ArrowUpRight /> : <ArrowDownRight />}Abrir {analysis.entry} virtual com estes limites</Button>}
      {position && analysis.exit === 'CLOSE' && <Button variant="secondary" disabled={busy} onClick={() => void exit()}>Confirmar saída virtual</Button>}
      {actionMessage && <p role="status" className="text-xs text-muted-foreground">{actionMessage}</p>}
      <p className="text-xs text-muted-foreground">A IA nunca entra, sai ou liga automação sozinha. Os botões acima usam somente saldo virtual, preço real atual e os limites da Carteira.</p>
    </div>}
    {context && <div className="space-y-2 border-t pt-3"><h3 className="flex items-center gap-2 text-xs font-semibold"><Newspaper className="size-4 text-info" />Contexto de notícias recuperado (RAG)</h3>{context.news.length ? <div className="grid gap-2 md:grid-cols-2">{context.news.map(item => <a key={`${item.link}-${item.title}`} href={item.link} target="_blank" rel="noreferrer" className="group rounded-xl border p-3 text-xs"><p className="line-clamp-2 font-medium group-hover:underline">{item.title}</p><p className="mt-2 flex items-center justify-between gap-2 text-muted-foreground"><span>{item.source}{item.assetMatch ? ` · ${symbol.replace('USDT', '')}` : ' · contexto geral'}</span><time>{Number.isFinite(Date.parse(item.date)) ? new Date(item.date).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'horário indisponível'}</time><ExternalLink className="size-3 shrink-0" /></p></a>)}</div> : <p className="text-xs text-muted-foreground">Nenhuma manchete disponível nesta análise.</p>}</div>}
  </section>;
}
