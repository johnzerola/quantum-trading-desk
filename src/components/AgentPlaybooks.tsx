import { BookOpen, Play, Square } from 'lucide-react';
import { PLAYBOOKS } from '@/lib/agent-playbooks';
import { TRADING_KNOWLEDGE } from '@/lib/trading-knowledge';
import { EVOLUTION, statsFor } from '@/lib/strategy-evolution';
import { strategySummary } from '@/lib/strategies';
import { useAgentsCtx } from './AgentsProvider';
import { Button } from './ui/button';

export function AgentPlaybooks() {
  const { agents, operations, strategyLibrary, bot } = useAgentsCtx();
  const books = Object.fromEntries(TRADING_KNOWLEDGE.map(k => [k.id, k]));
  const allOn = agents.every(a => bot.isEnabled(a.id));
  return <section className="panel space-y-4 p-5" aria-label="Estratégia de cada agente">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-lg font-semibold"><BookOpen className="size-5 text-primary" />Cada agente com sua tática</h2>
        <p className="mt-1 max-w-3xl text-xs text-muted-foreground">Os agentes analisam a cada minuto e compram/vendem com saldo virtual pela própria estratégia. Depois de {EVOLUTION.minTrades} operações com prejuízo e menos de {EVOLUTION.minWinRate * 100}% de acerto, o agente troca para a melhor estratégia comprovada ou uma ainda não testada. Funciona só com esta aba aberta.</p></div>
      <Button variant={allOn ? 'outline' : 'default'} onClick={() => bot.setAllEnabled(agents.map(a => a.id), !allOn)}>{allOn ? <><Square />Pausar todos</> : <><Play />Ligar todos (virtual)</>}</Button>
    </div>
    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{agents.map(agent => {
      const s = strategyLibrary.strategyFor(agent.id); const st = statsFor(operations, s.id, agent.id);
      const src = PLAYBOOKS.find(p => p.strategy.id === s.id)?.source;
      return <li key={agent.id} className="rounded-2xl bg-secondary p-4 text-xs" data-agent-playbook={agent.id}>
        <p className="flex items-center justify-between gap-2 text-sm font-semibold"><span>{agent.emoji} {agent.name}</span><span className={bot.isEnabled(agent.id) ? 'text-bull' : 'text-muted-foreground'}>{bot.isEnabled(agent.id) ? '● operando' : '○ pausado'}</span></p>
        <p className="mt-1 font-medium">{s.name} · {s.side}</p>
        <p className="text-muted-foreground">{strategySummary(s)} · stop {s.stopLossPct}% · meta {s.takeProfitPct}% · {s.maxMinutes} min</p>
        {src && books[src] && <p className="mt-1 text-muted-foreground">Base: {books[src].book} ({books[src].author})</p>}
        <p className="mt-2 tabular">{st.trades} ops recentes · {Math.round(st.winRate * 100)}% acerto · <span className={st.net >= 0 ? 'text-bull' : 'text-bear'}>{st.net >= 0 ? '▲' : '▼'} {st.net.toFixed(2)} USDT</span></p>
        <p className="mt-1 text-muted-foreground">{bot.messageFor(agent.id)}</p>
      </li>;
    })}</ul>
  </section>;
}
