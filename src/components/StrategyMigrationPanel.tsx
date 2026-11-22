import { useState } from 'react';
import { Database, Download } from 'lucide-react';
import { migrationSql, strategyToRow } from '@/lib/strategy-migration';
import { useAgentsCtx } from './AgentsProvider';
import { Button } from './ui/button';

export function StrategyMigrationPanel() {
  const { strategyLibrary } = useAgentsCtx();
  const [status, setStatus] = useState('');
  const manual = strategyLibrary.strategies.filter(s => s.origin === 'manual');
  const download = (name: string, content: string, type: string) => {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
  };
  const sql = () => migrationSql(strategyLibrary.strategies, strategyLibrary.assignments);
  return <section className="panel space-y-3 p-5" aria-label="Migração para banco">
    <h2 className="flex items-center gap-2 text-lg font-semibold"><Database className="size-5 text-primary" />Pronto para o banco real</h2>
    <p className="max-w-3xl text-xs text-muted-foreground">{manual.length} estratégia(s) manual(is) com stop, meta e tempo validados, mais os vínculos por agente. Hoje ficam salvas neste navegador; ao ligar um banco, crie as tabelas do esquema do projeto e rode este SQL (pode repetir sem duplicar).</p>
    <ul className="grid gap-2 text-xs md:grid-cols-2">{manual.map(s => <li key={s.id} className="rounded-xl bg-secondary px-3 py-2 tabular"><span className="font-medium">{s.name}</span> · {s.side} · stop {s.stopLossPct}% · meta {s.takeProfitPct}% · {s.maxMinutes} min · {s.notional} USDT</li>)}</ul>
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => { void navigator.clipboard.writeText(sql()).then(() => setStatus('SQL copiado.'), () => setStatus('Não foi possível copiar; use o download.')); }}><Database />Copiar SQL</Button>
      <Button variant="outline" onClick={() => download('estrategias.sql', sql(), 'text/sql')}><Download />Baixar SQL</Button>
      <Button variant="outline" onClick={() => download('estrategias.json', JSON.stringify({ trading_strategies: manual.map(strategyToRow), agent_strategy_assignments: Object.entries(strategyLibrary.assignments).filter(([, id]) => manual.some(s => s.id === id)).map(([agent_id, strategy_id]) => ({ agent_id, strategy_id })) }, null, 2), 'application/json')}><Download />Baixar JSON</Button>
    </div>
    {status && <p role="status" className="text-xs text-muted-foreground">{status}</p>}
  </section>;
}
