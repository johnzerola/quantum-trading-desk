import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { useAgentsCtx } from './AgentsProvider';
import { usePrefs } from './PrefsProvider';
import { fetchTickers, fmt } from '@/lib/market';
import { operationPnl } from '@/lib/agents';

export function OperationsPanel() {
  const { operations } = useAgentsCtx();
  const { hideValues } = usePrefs();
  const [prices, setPrices] = useState<Record<string,number>>({});
  useEffect(()=>{ if(!operations.some(o=>o.status==='open')) return; let dead=false;const load=()=>fetchTickers().then(ts=>{if(!dead)setPrices(Object.fromEntries(ts.map(t=>[t.symbol,+t.lastPrice])))}).catch(()=>{});load();const id=setInterval(load,15000);return()=>{dead=true;clearInterval(id)};},[operations.length]);
  return <section className="border-t pt-4">
    <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-semibold"><Activity className="size-4 text-bull" />Operações & resultados</h2><span className="font-mono text-xs text-muted-foreground">{operations.length} ordens</span></div>
    {!operations.length ? <div className="flex items-center gap-4 border-y border-dashed py-5"><Activity className="size-6 text-muted-foreground" /><div><p className="text-sm">Nenhuma operação recebida</p><p className="mt-1 text-xs text-muted-foreground">Aguardando o Executor</p></div></div> : <div className="overflow-x-auto"><table className="w-full text-left font-mono text-xs"><thead className="text-muted-foreground"><tr><th className="py-2">Ativo / lado</th><th>Entrada</th><th>Estado</th><th className="text-right">P&L · USDT</th></tr></thead><tbody>{operations.map(o=>{const mark=prices[o.symbol];const pnl=o.status==='closed'||mark!==undefined?operationPnl(o,mark??o.entry):null;return <tr key={o.id} className="border-t"><td className="py-3"><p>{o.symbol}</p><p className={o.side==='LONG'?'text-bull':'text-bear'}>{o.side}</p></td><td>{fmt(o.entry)}</td><td><p>{o.status==='open'?'Aberta':'Encerrada'}</p><p className="text-[10px] text-muted-foreground">{o.simulated?'DEMONSTRAÇÃO':'BACKEND'}</p></td><td className={`text-right ${pnl===null?'text-muted-foreground':pnl>=0?'text-bull':'text-bear'}`}><span className="inline-flex items-center gap-1">{pnl!==null&&(pnl>=0?<ArrowUpRight className="size-3"/>:<ArrowDownRight className="size-3"/>)}{pnl===null?'…':hideValues?'••••':`${pnl>=0?'+':''}${pnl.toFixed(2)}`}</span></td></tr>})}</tbody></table></div>}
  </section>;
}
