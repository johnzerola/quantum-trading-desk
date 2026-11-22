import { createFileRoute } from '@tanstack/react-router';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useAgentsCtx } from '@/components/AgentsProvider';
import { useMarks } from '@/hooks/use-marks';
import { OperationLedger, money } from '@/components/OperationLedger';
import { usePrefs, mask } from '@/components/PrefsProvider';
import { Button } from '@/components/ui/button';
import { netPnlOf } from '@/lib/trading';
import { paperBalances } from '@/lib/operation-history';
const HistoricalSimulation=lazy(()=>import('@/components/HistoricalSimulation'));
export const Route=createFileRoute('/operacoes')({head:()=>({meta:[{title:'Operações e simulação histórica — Trade Office'},{name:'description',content:'Entradas, saídas e resultados dos agentes; simulação de meses e anos com saldo virtual e histórico Binance.'},{property:'og:title',content:'Operações e simulação histórica — Trade Office'},{property:'og:description',content:'Acompanhe cada operação e o impacto no saldo virtual ao longo do tempo.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),component:Operations});
function Operations(){
  const {operations,agents}=useAgentsCtx();const {hideValues}=usePrefs();const {marks}=useMarks(true);
  const [tab,setTab]=useState('history'),[agent,setAgent]=useState('all'),[state,setState]=useState('all'),[source,setSource]=useState('all'),[search,setSearch]=useState('');
  const filtered=useMemo(()=>operations.filter(o=>(agent==='all'||o.agentId===agent)&&(state==='all'||o.status===state)&&(source==='all'||o.simulated===(source==='paper'))&&o.symbol.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>(b.openedAt??0)-(a.openedAt??0)),[operations,agent,state,source,search]);
  const realized=filtered.filter(o=>o.status==='closed').reduce((s,o)=>s+(netPnlOf(o)??0),0);
  const names=Object.fromEntries(agents.map(a=>[a.id,a.name]));
  const balances=useMemo(()=>paperBalances(operations),[operations]);
  return <main className="mx-auto max-w-[1600px] space-y-5 p-4 pb-24 md:p-6"><header><h1 className="text-2xl font-bold md:text-3xl">Operações</h1><p className="mt-1 text-sm text-muted-foreground">Entradas, saídas e resultado líquido de cada agente.</p></header>
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Visualização de operações"><Button role="tab" aria-selected={tab==='history'} variant={tab==='history'?'default':'outline'} onClick={()=>setTab('history')}>Operações dos agentes</Button><Button role="tab" aria-selected={tab==='years'} variant={tab==='years'?'default':'outline'} onClick={()=>setTab('years')}>Meses e anos</Button></div>
    {tab==='years'?<Suspense fallback={<p role="status">Preparando simulação histórica…</p>}><HistoricalSimulation/></Suspense>:<>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Filtros das operações">
        <label className="text-xs text-muted-foreground">Agente<select aria-label="Filtrar agente" value={agent} onChange={e=>setAgent(e.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-foreground"><option value="all">Todos os agentes</option>{agents.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}{[...new Set(operations.map(o=>o.agentId))].filter(id=>!names[id]).map(id=><option key={id}>{id}</option>)}</select></label>
        <label className="text-xs text-muted-foreground">Estado<select aria-label="Filtrar estado" value={state} onChange={e=>setState(e.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-foreground"><option value="all">Abertas e encerradas</option><option value="open">Abertas</option><option value="closed">Encerradas</option></select></label>
        <label className="text-xs text-muted-foreground">Origem<select aria-label="Filtrar origem" value={source} onChange={e=>setSource(e.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-foreground"><option value="all">Todas as origens</option><option value="paper">Simuladas</option><option value="backend">Backend</option></select></label>
        <label className="text-xs text-muted-foreground">Ativo<input aria-label="Buscar ativo nas operações" value={search} onChange={e=>setSearch(e.target.value)} placeholder="BTC, ETH, SOL…" className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-foreground"/></label>
      </section><p className="text-sm text-muted-foreground">{filtered.length} operações · acumulado encerrado {mask(hideValues,money(realized))} · abertas são resultado não realizado</p>
      <OperationLedger operations={filtered} marks={marks} names={names} balances={balances}/>
    </>}
  </main>;
}