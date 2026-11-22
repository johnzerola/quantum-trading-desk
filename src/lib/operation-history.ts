import type { Operation } from './agents';
import { netPnlOf, PAPER_START_USD } from './trading';
export function realizedByAgent(operations: Operation[], agentId: string) {
  const closed=operations.filter(o=>o.agentId===agentId&&o.status==='closed');
  let net=0, unavailable=0;
  for (const o of closed) { const value=netPnlOf(o);if(value===null||!Number.isFinite(value))unavailable++;else net+=value; }
  return { net, closed:closed.length, unavailable, source:closed.every(o=>o.simulated)?'SIMULADO':closed.every(o=>!o.simulated)?'BACKEND':'MISTO' };
}
/** Realized paper balance in close-time order; source filtering never rewrites past balances. */
export function paperBalances(operations:Operation[],initial=PAPER_START_USD){
  const balances:Record<string,{before:number;after:number;impactPct:number}>={};
  let balance=initial;
  const closed=operations.filter(o=>o.simulated&&o.status==='closed').sort((a,b)=>(a.closedAt??0)-(b.closedAt??0));
  for(const op of closed){const net=netPnlOf(op);if(net===null||!Number.isFinite(net))continue;const before=balance;balance+=net;balances[op.id]={before,after:balance,impactPct:before?net/before*100:0};}
  return balances;
}