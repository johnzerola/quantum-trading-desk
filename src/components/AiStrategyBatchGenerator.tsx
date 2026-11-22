import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { BookOpenCheck, LoaderCircle } from 'lucide-react';
import { generateCryptoStrategy } from '@/lib/strategy-generation.functions';
import { newsQuery } from '@/lib/news-query';
import { prepareStrategyContext } from '@/lib/strategy-context';
import { PLAYBOOKS } from '@/lib/agent-playbooks';
import { TRADING_KNOWLEDGE } from '@/lib/trading-knowledge';
import { strategyFromAi, strategySummary, type AiStrategy } from '@/lib/strategies';
import { useAgentsCtx } from './AgentsProvider';
import { usePrefs } from './PrefsProvider';
import { Button } from './ui/button';

interface BatchRow { agentId: string; status: 'waiting' | 'working' | 'done' | 'error'; draft?: AiStrategy; book?: string; error?: string }

export function AiStrategyBatchGenerator() {
  const queryClient = useQueryClient();
  const { symbol } = usePrefs();
  const { agents, limits, strategyLibrary } = useAgentsCtx();
  const [rows, setRows] = useState<BatchRow[]>([]);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const patch = (agentId: string, value: Partial<BatchRow>) => setRows(previous => previous.map(row => row.agentId === agentId ? { ...row, ...value } : row));

  const run = async () => {
    setRunning(true); setError(''); setMessage('');
    setRows(agents.map(agent => ({ agentId: agent.id, status: 'waiting' })));
    try {
      const news = await queryClient.ensureQueryData(newsQuery).catch(() => null);
      const context = await prepareStrategyContext({ symbol, feePct: limits.feePct, slippagePct: limits.slippagePct, news: news?.items ?? [] });
      let completed = 0;
      for (const agent of agents) {
        const source = PLAYBOOKS.find(playbook => playbook.agentId === agent.id)?.source;
        const knowledge = TRADING_KNOWLEDGE.find(entry => entry.id === source) ?? TRADING_KNOWLEDGE[0];
        if (!knowledge) continue;
        patch(agent.id, { status: 'working', book: knowledge.book });
        try {
          const response = await generateCryptoStrategy({ data: { ...context, brief: {
            agentName: agent.name, book: knowledge.book, author: knowledge.author, focus: knowledge.idea, rule: knowledge.rule,
          } } });
          if (response.error || !response.strategy) throw new Error(response.error ?? 'Estratégia indisponível.');
          const strategy = strategyFromAi(response.strategy, `ai-${knowledge.id}-${agent.id}`);
          strategyLibrary.upsert(strategy);
          strategyLibrary.assignMany([agent.id], strategy.id);
          patch(agent.id, { status: 'done', draft: response.strategy, book: knowledge.book });
          completed++;
        } catch (reason) {
          patch(agent.id, { status: 'error', error: reason instanceof Error ? reason.message : 'Falha nesta tática.' });
        }
      }
      setMessage(`${completed} de ${agents.length} táticas geradas, salvas e aplicadas individualmente. A automação não foi ligada.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível preparar o lote.');
    } finally { setRunning(false); }
  };

  return <section className="panel space-y-4 p-5" aria-label="Gerar táticas para todos com IA">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-lg font-semibold"><BookOpenCheck className="size-5 text-primary" />Uma tática dos livros para cada agente</h2>
        <p className="mt-1 max-w-3xl text-xs text-muted-foreground">Gera até sete propostas, uma por vez, usando o resumo associado a cada agente e os mesmos dados reais de mercado. Salvar e aplicar não inicia operações.</p></div>
      <Button disabled={running || !agents.length} onClick={() => void run()}>{running ? <LoaderCircle className="animate-spin" /> : <BookOpenCheck />}{running ? 'Criando táticas…' : 'Gerar e aplicar a cada agente'}</Button>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {rows.length > 0 && <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{rows.map(row => {
      const agent = agents.find(item => item.id === row.agentId);
      return <li key={row.agentId} className="rounded-2xl bg-secondary p-4 text-xs" data-ai-batch-agent={row.agentId}>
        <p className="flex items-center justify-between gap-2 text-sm font-semibold"><span>{agent?.emoji} {agent?.name ?? row.agentId}</span><span className={row.status === 'done' ? 'text-bull' : row.status === 'error' ? 'text-destructive' : 'text-muted-foreground'}>{row.status === 'done' ? '✓ aplicada' : row.status === 'working' ? '◌ gerando' : row.status === 'error' ? 'Falhou' : 'Aguardando'}</span></p>
        {row.book && <p className="mt-1 text-muted-foreground">Base: {row.book}</p>}
        {row.draft && <><p className="mt-2 font-medium">{row.draft.name} · {row.draft.side}</p><p className="mt-1 text-muted-foreground">{strategySummary({ ...row.draft, id: 'batch', origin: 'ai' })}</p><p className="mt-1 tabular">Stop {row.draft.stopLossPct}% · meta {row.draft.takeProfitPct}% · {row.draft.maxMinutes} min · {row.draft.notional} USDT</p><p className="mt-2 leading-relaxed text-muted-foreground">{row.draft.rationale}</p></>}
        {row.error && <p className="mt-2 text-destructive">{row.error}</p>}
      </li>;
    })}</ul>}
    {message && <p role="status" className="text-xs text-bull">{message} <Link to="/comparacao" className="font-medium text-primary underline underline-offset-4">Comparar quais funcionaram →</Link></p>}
    <p className="text-xs text-muted-foreground">“Funcionar” só pode ser avaliado depois, em dados fora da amostra e no saldo virtual. A referência ao livro não é evidência de lucro.</p>
  </section>;
}
