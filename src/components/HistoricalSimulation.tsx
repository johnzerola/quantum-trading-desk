import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Play, Square, Users } from 'lucide-react';
import { useAgentsCtx } from './AgentsProvider';
import { usePrefs, mask } from './PrefsProvider';
import { Button } from './ui/button';
import { OperationLedger, money } from './OperationLedger';
import { TAPE } from '@/lib/live-prices';
import { loadHistory, simulateHistory, type HistoricalResult, type HistoricalSettings } from '@/lib/historical-simulation';
import { strategySummary, type TradingStrategy } from '@/lib/strategies';

const iso=(ms:number)=>new Date(ms).toISOString().slice(0,10);
interface AgentRun { agentId:string; name:string; strategy:TradingStrategy; result:HistoricalResult }
export default function HistoricalSimulation() {
  const {limits,agents,strategyLibrary}=useAgentsCtx();const {symbol,setSymbol,hideValues}=usePrefs();
  const [start,setStart]=useState(''),[end,setEnd]=useState(''),[initial,setInitial]=useState(10000),[allocation,setAllocation]=useState(10),[agentId,setAgentId]=useState('all');
  const [runs,setRuns]=useState<AgentRun[]>([]),[focus,setFocus]=useState(''),[settings,setSettings]=useState<HistoricalSettings|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');const controller=useRef<AbortController|null>(null);
  useEffect(()=>{const today=Date.now();setEnd(iso(today));setStart(iso(today-180*86400000));return()=>controller.current?.abort();},[]);
  const preset=(days:number)=>{const until=end?Date.parse(end+'T00:00:00Z'):Date.now();setStart(iso(until-days*86400000));};
  const run=async()=>{
    const base={symbol,initial,allocationPct:allocation,start:Date.parse(start+'T00:00:00Z'),end:Date.parse(end+'T00:00:00Z'),limits:{...limits}};
    if (![base.start,base.end,initial,allocation].every(Number.isFinite)||base.start>=base.end||base.end>Date.now()||initial<=0||allocation<=0||allocation>100){setError('Escolha datas passadas, saldo positivo e exposição de até 100%.');return;}
    const abort=new AbortController();controller.current=abort;setBusy(true);setError('');
    try {
      const candles=await loadHistory(symbol,base.start,base.end,abort.signal);if(abort.signal.aborted)return;
      const selected=agentId==='all'?agents:agents.filter(agent=>agent.id===agentId);
      const output=selected.map(agent=>{const strategy=strategyLibrary.strategyFor(agent.id);return {agentId:agent.id,name:agent.name,strategy,result:simulateHistory(candles,{...base,strategy,agentId:agent.id})};});
      if(!output.length)throw new Error('Nenhum agente selecionado.');
      setRuns(output);setFocus(output[0]?.agentId??'');setSettings(base);
    } catch(e){if(!abort.signal.aborted)setError(e instanceof Error?e.message:'Não foi possível simular.');}
    finally{if(controller.current===abort){setBusy(false);controller.current=null;}}
  };
  const focused=runs.find(run=>run.agentId===focus)??runs[0],result=focused?.result;
  const balances=result?Object.fromEntries(result.trades.map(t=>[t.operation.id,{before:t.before,after:t.after,impactPct:t.impactPct}])):{};
  const curve=result?.curve??[],values=curve.map(p=>p.equity),lo=Math.min(result?.initial??initial,...values),hi=Math.max(result?.initial??initial,...values),span=Math.max(1,hi-lo);
  const points=curve.map((p,i)=>`${40+i/Math.max(1,curve.length-1)*920},${220-(p.equity-lo)/span*180}`).join(' ');
  return <div className="space-y-5">
    <section className="space-y-4 border-b pb-5">
      <div><h2 className="text-xl font-semibold">Saldo virtual de cada agente</h2><p className="mt-1 text-sm text-muted-foreground">SIMULAÇÃO HISTÓRICA · candles diários reais da Binance · cada agente usa a estratégia vinculada · não altera Carteira nem placar.</p></div>
      <div className="flex flex-wrap gap-2">{[[90,'3 meses'],[180,'6 meses'],[365,'1 ano'],[365*3,'3 anos'],[365*5,'5 anos']].map(([days,label])=><Button key={label} size="sm" variant="outline" disabled={busy} onClick={()=>preset(Number(days))}>{label}</Button>)}</div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <label className="col-span-2 text-xs text-muted-foreground">Agente<select aria-label="Agente da simulação histórica" disabled={busy} value={agentId} onChange={e=>setAgentId(e.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-background px-2 text-foreground"><option value="all">Todos os agentes · mesma carga de preços</option>{agents.map(agent=><option key={agent.id} value={agent.id}>{agent.name} · {strategyLibrary.strategyFor(agent.id).name}</option>)}</select></label>
        <label className="text-xs text-muted-foreground">Ativo<select aria-label="Ativo histórico" disabled={busy} value={symbol} onChange={e=>setSymbol(e.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-background px-2 text-foreground">{TAPE.map(s=><option key={s}>{s}</option>)}</select></label>
        <label className="text-xs text-muted-foreground">De (UTC)<input aria-label="Início do histórico" type="date" disabled={busy} value={start} onChange={e=>setStart(e.target.value)} className="mt-1 h-10 w-full min-w-0 rounded-lg border bg-background px-2 text-foreground"/></label>
        <label className="text-xs text-muted-foreground">Até (exclusivo, UTC)<input aria-label="Fim do histórico" type="date" disabled={busy} value={end} onChange={e=>setEnd(e.target.value)} className="mt-1 h-10 w-full min-w-0 rounded-lg border bg-background px-2 text-foreground"/></label>
        <label className="text-xs text-muted-foreground">Saldo inicial por agente<input aria-label="Saldo inicial histórico" type="number" min={1} disabled={busy} value={initial} onChange={e=>setInitial(Number(e.target.value))} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-foreground tabular"/></label>
        <label className="col-span-2 text-xs text-muted-foreground sm:col-span-1">Saldo por entrada (%)<input aria-label="Exposição histórica" type="number" min={0.1} max={100} disabled={busy} value={allocation} onChange={e=>setAllocation(Number(e.target.value))} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-foreground tabular"/></label>
      </div>
      <div className="flex flex-wrap items-center gap-3"><Button disabled={busy||!start||!end||!strategyLibrary.hydrated} onClick={()=>void run()}><Play className="size-4"/>{busy?'Carregando preços reais…':'Simular agentes'}</Button>{busy&&<Button variant="outline" onClick={()=>{controller.current?.abort();setBusy(false);}}><Square className="size-4"/>Cancelar</Button>}<p className="text-xs text-muted-foreground">Taxa {limits.feePct}% · slippage {limits.slippagePct}% por lado · <Link to="/estrategias" className="text-primary underline">configurar estratégias</Link></p></div>
      {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
    {runs.length>0&&settings&&<>
      <p className="text-sm text-muted-foreground" data-history-range>{settings.symbol} · {iso(runs[0]?.result.from?runs[0].result.from*1000:0)} a {iso(runs[0]?.result.to?runs[0].result.to*1000:0)} · preços reais · saldo inicial individual {mask(hideValues,`${initial.toFixed(2)} USDT`)}</p>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" aria-label="Saldos históricos por agente">{runs.map(run=><button type="button" key={run.agentId} data-agent-result={run.agentId} onClick={()=>setFocus(run.agentId)} className={`panel p-4 text-left transition-colors ${focused?.agentId===run.agentId?'ring-2 ring-ring':'hover:bg-accent'}`}><p className="flex items-center gap-2 text-xs text-muted-foreground"><Users className="size-3"/>{run.name}</p><p className="mt-2 break-words text-lg font-semibold tabular">{mask(hideValues,`${run.result.final.toFixed(2)} USDT`)}</p><p className={`mt-1 text-xs font-semibold tabular ${run.result.returnPct>=0?'text-bull':'text-bear'}`}>{run.result.returnPct>=0?'▲':'▼'} {run.result.returnPct.toFixed(2)}% · líquido {mask(hideValues,money(run.result.final-run.result.initial))}</p><p className="mt-2 line-clamp-2 text-[11px] text-muted-foreground">{run.strategy.side} · {strategySummary(run.strategy)} · {run.result.trades.length} operações</p></button>)}</section>
      {focused&&result&&<div className="space-y-5 border-t pt-5" data-agent-history-detail>
        <div><h3 className="text-lg font-semibold">{focused.name} · {focused.strategy.name}</h3><p className="mt-1 text-xs text-muted-foreground">Saldo final {mask(hideValues,`${result.final.toFixed(2)} USDT`)} · maior queda {result.maxDrawdownPct.toFixed(2)}% · {result.blocked} entradas bloqueadas pelo risco.</p></div>
        <section className="space-y-2" aria-label={`Crescimento de ${focused.name}`}><h4 className="font-semibold">Evolução do patrimônio virtual</h4>{!hideValues&&<svg viewBox="0 0 1000 260" className="h-60 w-full" role="img" aria-label={`Curva diária de ${focused.name}`}><line x1="40" y1="220" x2="960" y2="220" className="stroke-border"/><polyline points={points} fill="none" strokeWidth="2.5" className="stroke-primary"/><text x="40" y="250" className="fill-muted-foreground text-sm">{iso(result.from*1000)}</text><text x="960" y="250" textAnchor="end" className="fill-muted-foreground text-sm">{iso(result.to*1000)}</text></svg>}</section>
        <p className="text-xs text-muted-foreground">O candle fechado decide; a abertura seguinte executa. Stop e meta usam máximas/mínimas do candle com prioridade conservadora para o stop; tempo sai na próxima abertura. Custos estão incluídos. Resultados passados não garantem crescimento futuro.</p>
        <section aria-label="Impacto das operações históricas"><h4 className="mb-3 font-semibold">Cada operação e seu impacto</h4><OperationLedger operations={result.trades.map(t=>t.operation)} names={{[focused.agentId]:`${focused.name} · teste histórico`}} balances={balances}/></section>
      </div>}
    </>}
  </div>;
}
