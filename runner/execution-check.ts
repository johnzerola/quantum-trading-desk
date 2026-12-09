/** Explicit technical round trip, not a strategy signal or a learning example. */
import type {Operation} from '../src/lib/agents';
import {checkOrder,openPaper,type RiskLimits} from '../src/lib/trading';
export const EXECUTION_CHECK_ID='technical-execution-check';
export function executionCheck(ops:Operation[],market:number,cash:number,dailyPnl:number,limits:RiskLimits,now:number,id:string):Operation{
 if(!Number.isFinite(market)||market<=0)throw Error('Preço real fresco obrigatório.');
 if(ops.filter(o=>o.status==='open').length>=5)throw Error('Cinco posições já abertas.');
 if(ops.some(o=>o.agentId===EXECUTION_CHECK_ID&&now-(o.openedAt??0)<86400000))throw Error('Teste limitado a uma entrada por 24 horas.');
 const gate=checkOrder({notionalUsd:20,dailyPnlUsd:dailyPnl,limits:{...limits,maxOrderUsd:Math.min(20,limits.maxOrderUsd),maxDailyLossUsd:Math.min(3,limits.maxDailyLossUsd)},cashUsd:cash-20*limits.feePct/100});
 if(!gate.ok)throw Error(gate.reasons.join(' '));
 return {id,agentId:EXECUTION_CHECK_ID,symbol:'BTCUSDT',side:'LONG',status:'open',simulated:true,paperBot:true,
  openedAt:now,...openPaper(market,'LONG',20,limits),strategyId:'technical-round-trip-v1',
  strategyName:'Teste técnico de compra/venda · não é estratégia',takeProfitPct:.9,stopLossPct:.5,maxHoldMs:60000};
}
