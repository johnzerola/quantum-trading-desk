import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { BookOpen, ExternalLink } from 'lucide-react';
import { Button } from './ui/button';
import { usePrefs } from './PrefsProvider';
import { useAgentsCtx } from './AgentsProvider';
import { RESEARCH_ENGINES } from '@/lib/research-catalog';
import { scoreAgents } from '@/lib/trading';

export function ResearchPanel() {
  const { symbol } = usePrefs();
  const { agents, delegate, connected, operations } = useAgentsCtx();
  const [engineId, setEngineId] = useState<string>('freqtrade');
  const [agentId, setAgentId] = useState('quant');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const engine = RESEARCH_ENGINES.find(e => e.id === engineId) ?? RESEARCH_ENGINES[0];
  const scores = scoreAgents(operations.filter(o => o.symbol === symbol && o.status === 'closed' && (connected === 'live' ? !o.simulated : o.simulated)), {});
  const study = async () => {
    setBusy(true); setMessage('');
    try {
      await delegate('ceo', agentId, `Estudo descritivo de ${symbol}: avaliar ${engine.name} (${engine.repo}), análise técnica e notícias com URLs e horários. Comparar backtest fora da amostra, walk-forward, custos e drawdown. Não recomendar nem executar ordens. Não alegar rentabilidade sem evidência verificável.`);
      setMessage(connected === 'live' ? 'Estudo solicitado ao seu sistema; acompanhe as mensagens recebidas.' : 'Solicitação demonstrativa; nenhum motor ou modelo foi executado.');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Não foi possível solicitar o estudo.'); }
    finally { setBusy(false); }
  };
  return <section className="space-y-3 border-t pt-4" aria-label="Pesquisa de motores e agentes">
    <h2 className="flex items-center gap-2 text-sm font-semibold"><BookOpen className="size-4 text-primary" />Pesquisa & agentes · {symbol.replace('USDT','')}/USDT</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-xs text-muted-foreground">Motor para estudar<select aria-label="Motor para estudar" value={engineId} onChange={e => setEngineId(e.target.value)} className="h-10 w-full rounded-lg border bg-background px-3 text-sm text-foreground">{RESEARCH_ENGINES.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      <label className="space-y-1 text-xs text-muted-foreground">Agente pesquisador<select aria-label="Agente pesquisador" value={agentId} onChange={e => setAgentId(e.target.value)} className="h-10 w-full rounded-lg border bg-background px-3 text-sm text-foreground">{agents.filter(a => a.id !== 'ceo').map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
    </div>
    <p className="text-sm">{engine.focus}</p>
    <p className="text-xs text-muted-foreground">Referência, não conectado · {engine.license}. {engine.limits}</p>
    <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={busy || !agents.some(a => a.id === agentId)} onClick={study}><BookOpen />{busy ? 'Solicitando…' : connected === 'live' ? 'Solicitar estudo' : 'Demonstrar solicitação'}</Button><Button asChild size="sm" variant="ghost"><a href={`https://github.com/${engine.repo}`} target="_blank" rel="noreferrer">GitHub<ExternalLink /></a></Button><Button asChild size="sm" variant="ghost"><Link to="/noticias">Notícias & opiniões<ExternalLink /></Link></Button></div>
    {message && <p role="status" className="text-xs text-info">{message}</p>}
    <h3 className="text-xs font-semibold">Resultados registrados · {connected === 'live' ? 'backend (não simulados)' : 'operações simuladas'}</h3>
    {scores.length ? <div className="overflow-x-auto"><table className="w-full text-left text-xs tabular"><thead className="text-muted-foreground"><tr><th className="py-2">Agente</th><th>Fechadas</th><th>Acerto</th><th>Líquido USDT</th><th>Maior queda USDT</th></tr></thead><tbody>{scores.map(s => <tr key={s.agentId} className="border-t"><td className="py-2">{agents.find(a => a.id === s.agentId)?.name ?? s.agentId}</td><td>{s.closed}</td><td>{s.winRate === null ? '—' : `${(s.winRate * 100).toFixed(1)}%`}</td><td className={s.realized >= 0 ? 'text-bull' : 'text-bear'}>{s.realized.toFixed(2)}</td><td>{s.maxDrawdown.toFixed(2)}</td></tr>)}</tbody></table></div> : <p className="text-xs text-muted-foreground">Sem operações fechadas deste ativo para comparar agentes.</p>}
    <p className="text-xs text-muted-foreground">Não há ranking público confiável de IA lucrativa conectado. Acerto isolado e estrelas no GitHub não comprovam lucro; compare amostra, período, custos e validação fora da amostra.</p>
  </section>;
}