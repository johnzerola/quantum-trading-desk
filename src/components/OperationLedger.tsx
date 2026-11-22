import { useState } from 'react';
import type { Operation } from '@/lib/agents';
import { netPnlOf } from '@/lib/trading';
import { fmt } from '@/lib/market';
import { usePrefs, mask } from './PrefsProvider';
import { Button } from './ui/button';

export const money = (value:number) => `${value>0?'▲ +':value<0?'▼ −':'● '}${Math.abs(value).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})} USDT`;
const time=(ms?:number)=>ms?new Date(ms).toLocaleString('pt-BR',{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
export function OperationLedger({operations,marks={},names={},balances={}}:{operations:Operation[];marks?:Record<string,number>;names?:Record<string,string>;balances?:Record<string,{before:number;after:number;impactPct:number}>}) {
  const { hideValues }=usePrefs();const [count,setCount]=useState(25);
  return <><div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm">
    <thead className="text-xs text-muted-foreground"><tr>{['Agente / ativo','Estado','Entrada / saída (UTC)','Preço entrada → saída','Quantidade','Taxas','Líquido','Impacto no saldo'].map(t=><th key={t} className="px-3 py-3">{t}</th>)}</tr></thead>
    <tbody>{operations.slice(0,count).map(o=>{const pnl=netPnlOf(o,marks[o.symbol]),balance=balances[o.id];return <tr key={o.id} className="border-t" data-operation-row>
      <td className="px-3 py-3 font-medium">{names[o.agentId]??o.agentId}<p>{o.symbol} · {o.side}</p><p className="text-xs text-muted-foreground">{o.simulated?'SIMULADA':'BACKEND'}</p></td>
      <td className="px-3">{o.status==='open'?'● Aberta':'○ Encerrada'}<p className="text-xs text-muted-foreground">{o.exitReason??''}</p></td>
      <td className="px-3 text-xs tabular">{time(o.openedAt)}<br/>{time(o.closedAt)}</td>
      <td className="px-3 tabular">{mask(hideValues,fmt(o.entry))} → {mask(hideValues,o.exit===undefined?'—':fmt(o.exit))}<p className="text-xs text-muted-foreground">mercado {mask(hideValues,o.entryMarket===undefined?'—':fmt(o.entryMarket))} → {mask(hideValues,o.exitMarket===undefined?'—':fmt(o.exitMarket))}</p></td>
      <td className="px-3 tabular">{mask(hideValues,fmt(o.quantity))}</td><td className="px-3 tabular">{mask(hideValues,((o.feeIn??0)+(o.feeOut??0)).toFixed(2))}</td>
      <td className={`px-3 font-semibold tabular ${pnl===null?'text-muted-foreground':pnl<0?'text-bear':pnl>0?'text-bull':''}`}>{pnl===null?'Preço indisponível':mask(hideValues,money(pnl))}{o.status==='open'&&<p className="text-xs text-muted-foreground">não realizado</p>}</td>
      <td className="px-3 text-xs tabular">{balance?<>{mask(hideValues,balance.before.toFixed(2))} → {mask(hideValues,balance.after.toFixed(2))}<p>{mask(hideValues,`${balance.impactPct.toFixed(2)}%`)}</p></>:'—'}</td>
    </tr>})}</tbody>
  </table></div>{!operations.length&&<p className="py-8 text-center text-sm text-muted-foreground">Nenhuma operação neste filtro.</p>}{operations.length>count&&<Button variant="ghost" onClick={()=>setCount(n=>n+25)}>Mais operações ({operations.length-count})</Button>}</>;
}