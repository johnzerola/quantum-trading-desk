/** Forward validation wallet only: historical results are negative, so no promotion to main wallet. */
import {DurableStore} from './durable-store';
import {join} from 'node:path';
import {STATE_DIR} from './paths';
import {rangeDecision,fiveMinuteBars} from '../src/lib/range-pilot';
import {technicalEntryGate} from '../src/lib/technical-gate';
import {openPaper,closePaper,paperAccount,dailyPnl} from '../src/lib/trading';
import {council,newTeam} from '../src/lib/team-council';
import {botExit} from '../src/lib/paper-bot';
import type {Candle} from '../src/lib/market';
import type {Operation} from '../src/lib/agents';
const limits={feePct:.1,slippagePct:.05,maxOrderUsd:20,maxDailyLossUsd:3,killSwitch:false};
const store=new DurableStore(join(STATE_DIR,'range-shadow.json'));
let state=(store.load() as any)??{operations:[] as Operation[],strategies:[],limits,team:newTeam()};
let checks:unknown[]=[];
export function manageRangeExits(market:number,now=Date.now()){
 if(!Number.isFinite(market)||market<=0)throw Error('Invalid real mark');let changed=false;
 for(const op of state.operations as Operation[]){if(op.status!=='open')continue;const reason=botExit(op,market,now);if(reason){Object.assign(op,closePaper(op,market),{status:'closed',closedAt:now,exitReason:reason});changed=true}}
 if(changed)store.save(JSON.stringify(state));
}
export function rangeShadowCycle(rows:Candle[],context:unknown,market:number,now=Date.now()){
 if(!Number.isFinite(market)||market<=0)throw Error('Invalid real mark');
 const marks={BTCUSDT:market};
 manageRangeExits(market,now);
 const ids=['shadow-range-long','shadow-range-short'];const team=council(state.operations,ids,state.team,now);state.team=team.state;checks=[];
 for(const side of ['LONG','SHORT'] as const){
  const agentId=side==='LONG'?ids[0]:ids[1];
  const decision=rangeDecision(fiveMinuteBars(rows,now),side,.1,.05,now);
  const gate=technicalEntryGate(context,'BTCUSDT',side,decision.targetPct||1,.1,.05,now,'range');
  checks.push({agentId,signal:decision,technical:gate,retired:Boolean(state.team.retired[agentId])});
  if(!decision.entry||!gate.ok||!team.active.includes(agentId)||state.operations.some((o:Operation)=>o.agentId===agentId&&o.status==='open'))continue;
  const last=Math.max(0,...state.operations.filter((o:Operation)=>o.agentId===agentId).map((o:Operation)=>o.closedAt??o.openedAt??0));
  if(now-last<300000||dailyPnl(state.operations,marks,now)<=-3||paperAccount(state.operations,marks,1000).cash<20.02)continue;
  state.operations.push({id:crypto.randomUUID(),agentId,symbol:'BTCUSDT',side,status:'open',simulated:true,paperBot:true,openedAt:now,
   ...openPaper(market,side,20,limits),stopLossPct:decision.stopPct,takeProfitPct:decision.targetPct,maxHoldMs:180*60000,strategyId:'range-fixed-v1',strategyName:'Pesquisa lateral separada'});
 }
 if(state.operations.length>10000)throw Error('Shadow history capacity reached');
 store.save(JSON.stringify(state));
}
export function rangeShadowReport(marks:Record<string,number>){return {mode:'SEPARATE_FORWARD_VALIDATION',mainWalletMutations:0,promotionAllowed:false,
 status:'HISTORICAL_EDGE_NOT_DEMONSTRATED',account:paperAccount(state.operations,marks,1000),operations:state.operations,checks,
 limits:{notionalUsd:20,maxPositions:2,maxDailyLossUsd:3,retireAfterConsecutiveLosses:3},
 note:'Conta fictícia de pesquisa, separada do saldo principal. Resultados históricos negativos; não promovida.'}}
