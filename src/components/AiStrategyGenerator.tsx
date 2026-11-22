import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { BrainCircuit, Save, ShieldCheck } from 'lucide-react';
import { generateCryptoStrategy } from '@/lib/strategy-generation.functions';
import { buildAnalysisContext, closedCandles } from '@/lib/analysis';
import { fetchKlines } from '@/lib/market';
import { bootstrapBatch, estimateParams, MONTE_CARLO_PATHS, summarize } from '@/lib/montecarlo';
import { newsQuery } from '@/lib/news-query';
import { strategyFromAi, strategySummary, type AiStrategy } from '@/lib/strategies';
import { useAgentsCtx } from './AgentsProvider';
import { usePrefs } from './PrefsProvider';
import { Button } from './ui/button';

export function AiStrategyGenerator() {
  const queryClient = useQueryClient();
  const { symbol } = usePrefs();
  const { agents, limits, strategyLibrary } = useAgentsCtx();
  const [agentId, setAgentId] = useState('exec');
  const [draft, setDraft] = useState<AiStrategy | null>(null);
  const [phase, setPhase] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [savedId, setSavedId] = useState('');

  const run = async () => {
    setPhase('Carregando candles reais e notícias…'); setError(''); setMessage(''); setDraft(null); setSavedId('');
    try {
      const [raw, news] = await Promise.all([fetchKlines(symbol, '1h', 500), queryClient.ensureQueryData(newsQuery).catch(() => null)]);
      const candles = closedCandles(raw, '1h');
      setPhase('Validando candidatas e calculando 10.000 cenários…');
      const { last, returns } = estimateParams(candles);
      const finals: number[] = [];
      for (let done = 0; done < MONTE_CARLO_PATHS; done += 250) {
        for (const path of bootstrapBatch(last, returns, 24, 250)) { const value = path.at(-1); if (value !== undefined) finals.push(value); }
        await new Promise(resolve => setTimeout(resolve, 0));
      }
      const mc = summarize(finals, last);
      const context = buildAnalysisContext({ candles, symbol, interval: '1h', monteCarlo: { paths: MONTE_CARLO_PATHS, horizon: 24, probUp: mc.probUp, var95: Math.max(0, mc.var95), p5: mc.p5, p50: mc.p50, p95: mc.p95 }, news: news?.items ?? [], position: null, feePct: limits.feePct, slippagePct: limits.slippagePct });
      setPhase('IA compondo regras e limites…');
      const response = await generateCryptoStrategy({ data: context });
      if (response.error || !response.strategy) { setError(response.error ?? 'Estratégia indisponível.'); return; }
      setDraft(response.strategy);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível gerar agora.'); }
    finally { setPhase(''); }
  };

  const save = (apply: boolean) => {
    if (!draft) return;
    try {
      const id = savedId || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `ai-${Date.now()}`);
      const strategy = strategyFromAi(draft, id);
      strategyLibrary.upsert(strategy);
      const targets = agentId === 'all' ? agents.map(agent => agent.id) : [agentId];
      if (apply) strategyLibrary.assignMany(targets, strategy.id);
      setSavedId(id); setMessage(apply ? `Salva e aplicada a ${agentId === 'all' ? `todos os ${agents.length} agentes` : agents.find(agent => agent.id === agentId)?.name ?? 'agente'} com stop ${strategy.stopLossPct}%, meta ${strategy.takeProfitPct}% e tempo ${strategy.maxMinutes} min. Automação continua desligada.` : 'Estratégia salva para revisão e aplicação manual.');
    } catch { setError('Os parâmetros não passaram na validação local; nada foi aplicado.'); }
  };

  return <section className="panel space-y-4 p-5" aria-label="Gerador de estratégias com IA">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="flex items-center gap-2 text-lg font-semibold"><BrainCircuit className="size-5 text-primary" />Gerar estratégia com IA</h2><p className="mt-1 max-w-3xl text-xs text-muted-foreground">Sob demanda · {symbol.replace('USDT', '')}/USDT em candles de 1h · mercado, Monte Carlo, holdout e notícias reais. A IA propõe; você decide salvar e aplicar.</p></div><Button disabled={Boolean(phase)} onClick={() => void run()}>{phase || 'Gerar parâmetros com IA'}</Button></div>
    <label className="block max-w-sm text-xs text-muted-foreground">Agente para aplicar depois de salvar<select aria-label="Agente da estratégia IA" value={agentId} onChange={event => setAgentId(event.target.value)} className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm text-foreground"><option value="all">Todos os agentes</option>{agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}</select></label>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {draft && <div className="space-y-4 border-t pt-4" data-ai-strategy><div className="grid gap-3 md:grid-cols-3"><div className="rounded-2xl bg-secondary p-4"><p className="text-xs text-muted-foreground">Nome e regra</p><p className="mt-1 font-semibold">{draft.name}</p><p className="mt-1 text-xs text-muted-foreground">{draft.side} · {strategySummary({ ...draft, id: 'draft', origin: 'ai' })}</p></div><div className="rounded-2xl bg-secondary p-4"><p className="text-xs text-muted-foreground">Limites líquidos</p><p className="mt-1 font-semibold tabular">Stop {draft.stopLossPct}% · meta {draft.takeProfitPct}%</p><p className="mt-1 text-xs text-muted-foreground">Tempo máximo {draft.maxMinutes} min</p></div><div className="rounded-2xl bg-secondary p-4"><p className="text-xs text-muted-foreground">Tamanho virtual</p><p className="mt-1 font-semibold tabular">{draft.notional} USDT</p><p className="mt-1 text-xs text-muted-foreground">Limitado novamente pelo risco da Carteira.</p></div></div><p className="text-sm leading-relaxed">{draft.rationale}</p><ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">{draft.evidence.map(item => <li key={item}>{item}</li>)}</ul><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => save(false)}><Save />{savedId ? 'Atualizar estratégia salva' : 'Salvar estratégia'}</Button><Button onClick={() => save(true)}><ShieldCheck />{savedId ? 'Aplicar ao agente' : 'Salvar e aplicar ao agente'}</Button></div></div>}
    {message && <p role="status" className="text-xs text-bull">{message} {savedId && <Link to="/comparacao" className="font-medium text-primary underline underline-offset-4">Comparar saldos →</Link>}</p>}
    <p className="text-xs text-muted-foreground">Gerar, salvar ou aplicar não abre posição e não liga automação. Resultados históricos e confiança da IA não garantem retorno.</p>
  </section>;
}
