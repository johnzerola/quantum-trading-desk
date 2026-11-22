import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { BookOpen, Repeat, Search } from 'lucide-react';
import { useAgentsCtx } from '@/components/AgentsProvider';
import { API_URL } from '@/lib/backend';
import { BASE_CORPUS, lessonsFrom, searchKnowledge, type KnowledgeDoc } from '@/lib/knowledge-rag';
import type { EvolutionEvent } from '@/lib/strategy-evolution';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export const Route = createFileRoute('/conhecimento')({
  head: () => ({ meta: [
    { title: 'Conhecimento e evolução dos agentes — Trade Office' },
    { name: 'description', content: 'Base de treinamento de trade e cripto com busca, lições das operações e trocas de estratégia dos agentes.' },
    { property: 'og:title', content: 'Conhecimento e evolução dos agentes — Trade Office' },
    { property: 'og:description', content: 'RAG de trade e cripto e histórico de trocas de estratégia em equipe.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: KnowledgePage,
});

const remote = Boolean(API_URL);

function KnowledgePage() {
  const { operations } = useAgentsCtx();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const remoteKnowledge = useQuery({ queryKey: ['runner-knowledge', q], enabled: remote, refetchInterval: 15_000, queryFn: async () => (await (await fetch(`${API_URL}/knowledge?q=${encodeURIComponent(q)}`)).json()) as { total: number; results: Array<KnowledgeDoc & { score: number }> } });
  const evolution = useQuery({ queryKey: ['runner-evolution'], enabled: remote, refetchInterval: 15_000, queryFn: async () => (await (await fetch(`${API_URL}/evolution`)).json()) as { events: EvolutionEvent[] } });
  const localDocs = useMemo(() => [...lessonsFrom(operations), ...BASE_CORPUS], [operations]);
  const results = remote && remoteKnowledge.data ? remoteKnowledge.data.results : searchKnowledge(localDocs, q, 20);
  const total = remote && remoteKnowledge.data ? remoteKnowledge.data.total : localDocs.length;

  const addNote = async () => {
    if (!remote) { setMsg('Sem o motor 24h configurado, novas notas não são salvas. Conecte o motor para gravar no banco.'); return; }
    const r = await fetch(`${API_URL}/knowledge`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, text, tags: [] }) });
    setMsg(r.ok ? 'Nota salva no banco do motor.' : 'Não foi possível salvar a nota.');
    if (r.ok) { setTitle(''); setText(''); void qc.invalidateQueries({ queryKey: ['runner-knowledge'] }); }
  };

  return <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
    <header className="space-y-1">
      <h1 className="flex items-center gap-2 text-2xl font-semibold"><BookOpen className="h-6 w-6 text-primary" /> Conhecimento dos agentes</h1>
      <p className="text-sm text-muted-foreground">Fonte: {remote ? 'motor 24h (atualiza a cada 15 s)' : 'navegador — livros, cripto e lições das suas operações virtuais'} · {total} documentos. Busca por relevância, sem IA inventando dados.</p>
    </header>
    <section className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <div className="space-y-3 rounded-lg border border-border bg-card p-4">
        <label className="flex items-center gap-2"><Search className="h-4 w-4 text-muted-foreground" /><Input aria-label="Buscar no conhecimento" placeholder="ex.: stop volatilidade, funding, erro BTC" value={q} onChange={e => setQ(e.target.value)} /></label>
        <ul className="space-y-2">
          {results.map(d => <li key={d.id} className="rounded-md border border-border p-3">
            <div className="flex items-center justify-between gap-2 text-sm font-medium"><span>{d.title}</span><span className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">{d.source}</span></div>
            <p className="mt-1 text-sm text-muted-foreground">{d.text}</p>
          </li>)}
          {!results.length && <li className="text-sm text-muted-foreground">Nada encontrado.</li>}
        </ul>
      </div>
      <div className="space-y-6">
        <div className="space-y-2 rounded-lg border border-border bg-card p-4">
          <h2 className="font-semibold">Adicionar treinamento</h2>
          <Input aria-label="Título" placeholder="Título" value={title} onChange={e => setTitle(e.target.value)} />
          <Textarea aria-label="Texto" placeholder="Regra, ideia ou observação de mercado" value={text} onChange={e => setText(e.target.value)} />
          <Button onClick={() => void addNote()} disabled={!title.trim() || !text.trim()}>Salvar</Button>
          {msg && <p className="text-xs text-muted-foreground">{msg}</p>}
        </div>
        <div className="space-y-2 rounded-lg border border-border bg-card p-4">
          <h2 className="flex items-center gap-2 font-semibold"><Repeat className="h-4 w-4" /> Trocas de estratégia</h2>
          <p className="text-xs text-muted-foreground">Após 5 operações com prejuízo e menos de 40% de acerto, o agente adota a melhor estratégia comprovada da equipe ou cria uma versão refinada (stop menor, meta ≥ 1,5× stop).</p>
          {remote ? <ul className="space-y-1 text-sm">{(evolution.data?.events ?? []).slice(0, 30).map(e => <li key={`${e.at}-${e.agentId}`}><b>{e.agentId}</b> → {e.toName} <span className="text-muted-foreground">({e.refined ? 'refinada' : 'da equipe'} · {e.reason})</span></li>)}{!evolution.data?.events.length && <li className="text-muted-foreground">Nenhuma troca ainda.</li>}</ul>
            : <p className="text-sm text-muted-foreground">No navegador, as trocas aparecem nas notas de cada agente na página Estratégias.</p>}
        </div>
      </div>
    </section>
  </main>;
}
