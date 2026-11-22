import { useEffect, useRef, useState } from 'react';
import { Play, Square } from 'lucide-react';
import { useAgentsCtx } from './AgentsProvider';
import { usePrefs, mask } from './PrefsProvider';
import { Button } from './ui/button';
import { OperationLedger, money } from './OperationLedger';
import { TAPE } from '@/lib/live-prices';
import { loadHistory, simulateHistory, type HistoricalResult, type HistoricalSettings, type HistoricalStrategy } from '@/lib/historical-simulation';

const iso=(ms:number)=>new Date(ms).toISOString().slice(0,10);
export default function HistoricalSimulation() {
  const {limits}=useAgentsCtx();const {symbol,setSymbol,hideValues}=usePrefs();
  const [start,setStart]=useState(''),[end,setEnd]=useState(''),[initial,setInitial]=useState(10000),[allocation,setAllocation]=useState(10),[strategy,setStrategy]=useState<HistoricalStrategy>('sma');
  const [result,setResult]=useState<HistoricalResult|null>(null),[settings,setSettings]=useState<HistoricalSettings|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');const controller=useRef<AbortController|null>(null);
  useEffect(()=>{const today=Date.now();setEnd(iso(today));setStart(iso(today-365*86400000));return()=>controller.current?.abort();},[]);
  const preset=(days:number)=>{const until=end?Date.parse(end+'T00:00:00Z'):Date.now();setStart(iso(until-days*86400000));};
  const run=async()=>{
    const input:HistoricalSettings={symbol,initial,allocationPct:allocation,start:Date.parse(start+'T00:00:00Z'),end:Date.parse(end+'T00:00:00Z'),limits:{...limits},strategy};
    if (![input.start,input.end,initial,allocation].every(Number.isFinite)||input.start>=input.end||input.end>Date.now()||initial<=0||allocation<=0||allocation>100){setError('Escolha datas passadas, saldo positivo e exposição de até 100%.');return;}
    const abort=new AbortController();controller.current=abort;setBusy(true);setError('');
    try {const candles=await loadHistory(symbol,input.start,input.end,abort.signal);if(abort.signal.aborted)return;const output=simulateHistory(candles,input);setResult(output);setSettings(input);}
    catch(e){if(!abort.signal.aborted)setError(e instanceof Error?e.message:'Não foi possível simular.');}
    finally{if(controller.current===abort){setBusy(false);controller.current=null;}}
  };
  const balances=result?Object.fromEntries(result.trades.map(t=>[t.operation.id,{before:t.before,after:t.after,impactPct:t.impactPct}])):{};
  const curve=result?.curve??[],values=curve.map(p=>p.equity),lo=Math.min(result?.initial??initial,...values),hi=Math.max(result?.initial??initial,...values),span=Math.max(1,hi-lo);
  const points=curve.map((p,i)=>`${40+i/Math.max(1,curve.length-1)*920},${220-(p.equity-lo)/span*180}`).join(' ');
  return <div className="space-y-5">
    <section className="space-y-4 border-b pb-5">
      <div><h2 className="text-xl font-semibold">Saldo virtual ao longo do tempo</h2><p className="mt-1 text-sm text-muted-foreground">SIMULAÇÃO HISTÓRICA · somente candles diários reais da Binance, sem preços sintéticos · não altera sua Carteira nem o placar.</p></div>
      <div className="flex flex-wrap gap-2">{[[90,'3 meses'],[180,'6 meses'],[365,'1 ano'],[365*3,'3 anos'],[365*5,'5 anos']].map(([days,label])=><Button key={label} size="sm" variant="outline" disabled={busy} onClick={()=>preset(Number(days))}>{label}</Button>)}</div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <label className="text-xs text-muted-foreground">Estratégia<select aria-label="Estratégia histórica" disabled={busy} value={strategy} onChange={e=>setStrategy(e.target.value as HistoricalStrategy)} className="mt-1 h-10 w-full rounded-lg border bg-background px-2 text-foreground"><option value="sma">Médias 5/20</option><option value="rsi">RSI 14 · 30/55</option><option value="breakout">Rompimento 20/10</option></select></label>
        <label className="text-xs text-muted-foreground">Ativo<select aria-label="Ativo histórico" disabled={busy} value={symbol} onChange={e=>setSymbol(e.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-background px-2 text-foreground">{TAPE.map(s=><option key={s}>{s}</option>)}</select></label>
        <label className="text-xs text-muted-foreground">De (UTC)<input aria-label="Início do histórico" type="date" disabled={busy} value={start} onChange={e=>setStart(e.target.value)} className="mt-1 h-10 w-full min-w-0 rounded-lg border bg-background px-2 text-foreground"/></label>
        <label className="text-xs text-muted-foreground">Até (exclusivo, UTC)<input aria-label="Fim do histórico" type="date" disabled={busy} value={end} onChange={e=>setEnd(e.target.value)} className="mt-1 h-10 w-full min-w-0 rounded-lg border bg-background px-2 text-foreground"/></label>
        <label className="text-xs text-muted-foreground">Saldo inicial (USDT)<input aria-label="Saldo inicial histórico" type="number" min={1} disabled={busy} value={initial} onChange={e=>setInitial(Number(e.target.value))} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-foreground tabular"/></label>
        <label className="text-xs text-muted-foreground">Saldo por entrada (%)<input aria-label="Exposição histórica" type="number" min={0.1} max={100} disabled={busy} value={allocation} onChange={e=>setAllocation(Number(e.target.value))} className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-foreground tabular"/></label>
      </div>
      <div className="flex flex-wrap items-center gap-3"><Button disabled={busy||!start||!end} onClick={()=>void run()}><Play className="size-4"/>{busy?'Carregando histórico…':'Simular período'}</Button>{busy&&<Button variant="outline" onClick={()=>{controller.current?.abort();setBusy(false);}}><Square className="size-4"/>Cancelar</Button>}<p className="text-xs text-muted-foreground">Taxa {limits.feePct}% · slippage {limits.slippagePct}% por lado · máximo {mask(hideValues,`${limits.maxOrderUsd} USDT`)} por entrada{limits.killSwitch?' · trava ativa: entradas bloqueadas':''}</p></div>
      {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
    {result&&settings&&<>
      <p className="text-sm text-muted-foreground" data-history-range>{settings.symbol} · {iso(result.from*1000)} a {iso(result.to*1000)} · {result.curve.length} dias disponíveis · taxa {settings.limits.feePct}% · slippage {settings.limits.slippagePct}%</p>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Resultado histórico">{[['Saldo final',`${result.final.toFixed(2)} USDT`],['Variação',`${result.returnPct.toFixed(2)}%`],['Maior queda',`${result.maxDrawdownPct.toFixed(2)}%`],['Operações',`${result.trades.length} · ${result.blocked} bloqueadas`]].map(([label,value])=><div key={label} className="panel p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 break-words text-lg font-semibold tabular">{mask(hideValues,value??'')}</p></div>)}</section>
      <section className="space-y-2" aria-label="Crescimento do saldo"><h3 className="font-semibold">Evolução do patrimônio virtual</h3><p className="text-xs text-muted-foreground">Inicial {mask(hideValues,`${result.initial.toFixed(2)} USDT`)} · líquido {mask(hideValues,money(result.final-result.initial))}</p>
        {!hideValues&&<svg viewBox="0 0 1000 260" className="h-60 w-full" role="img" aria-label="Curva diária do patrimônio, líquida de custos"><line x1="40" y1="220" x2="960" y2="220" className="stroke-border"/><polyline points={points} fill="none" strokeWidth="2.5" className="stroke-primary"/><text x="40" y="250" className="fill-muted-foreground text-sm">{iso(result.from*1000)}</text><text x="960" y="250" textAnchor="end" className="fill-muted-foreground text-sm">{iso(result.to*1000)}</text></svg>}
      </section>
      <p className="text-xs text-muted-foreground">O sinal usa apenas o candle diário já fechado e a execução acontece na abertura do dia seguinte. Exposição acompanha o saldo e respeita os limites da Carteira. Posições são liquidadas ao fim; resultados passados não garantem crescimento futuro.</p>
      <section aria-label="Impacto das operações históricas"><h3 className="mb-3 font-semibold">Cada operação e seu impacto</h3><OperationLedger operations={result.trades.map(t=>t.operation)} names={{exec:'Executor · teste histórico'}} balances={balances}/></section>
    </>}
  </div>;
}