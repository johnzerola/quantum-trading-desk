import {DEMO_ENTRY_USD,demoEntryNotional} from '../src/lib/demo-entry-size';
import { mkdir, rename } from 'node:fs/promises';
import { dirname,join } from 'node:path';
import {DurableStore} from './durable-store';
import {collectMarks} from './quote-marks';
import {runnerRoster} from '../src/lib/runner-snapshot';
import {INITIAL_AGENTS} from '../src/lib/agents';
import {snapshotFresh,readinessOf} from './readiness';
import {rangeShadowCycle,rangeShadowReport,manageRangeExits} from './range-shadow';
import {executionCheck,EXECUTION_CHECK_ID} from './execution-check';
import {DurableAudit} from './durable-audit';
import {newLearning,applyLearningModels,learnedPilotStrategies,validLearned,type LearningState} from '../src/lib/paper-learning';
import type { Operation } from '../src/lib/agents';
import { PLAYBOOKS } from '../src/lib/agent-playbooks';
import { fetchExecutionPrice, fetchKlines } from '../src/lib/market';
import { botExit, shouldReenter } from '../src/lib/paper-bot';
import { evaluateLatestStrategy, StrategySchema, strategySettings, type TradingStrategy } from '../src/lib/strategies';
import { checkOrder, closePaper, dailyPnl, DEFAULT_LIMITS, openPaper, paperAccount, type RiskLimits } from '../src/lib/trading';
import { toBankOrder } from '../src/lib/bank-sync';
import { evolveTeam, type EvolutionEvent } from '../src/lib/strategy-evolution';
import { BASE_CORPUS, lessonsFrom, searchKnowledge, type KnowledgeDoc } from '../src/lib/knowledge-rag';
import { allowMutation, validateSavedState } from './safety';
import { portfolioGate } from '../src/lib/portfolio-guard';
import { installFileFeed } from './file-feed';
import { council, newTeam, type TeamState } from '../src/lib/team-council';
import { readNews, readNewsAI } from './news-feed';
import { estimateBook } from '../src/lib/execution-observer';
import { compareNewsFilter } from '../src/lib/news-experiments';
import { walkForwardResearch } from '../src/lib/validated-research';
import { robustnessReport } from '../src/lib/robustness-engine';
import { technicalEntryGate } from '../src/lib/technical-gate';
import {newForward,withRangePilots,rotatePilots,pilotStrategies,pilotSignal,resumePaper,pilotBudgetAllows,type ForwardState} from '../src/lib/continuous-demo';
import {runtimeCoverage} from '../src/lib/runtime-coverage';
import {operatorRoster} from '../src/lib/operator-profiles';
import {pilotOpportunities} from '../src/lib/pilot-opportunities';
import {newQuantlabDemo,selectQuantlab,scheduleQuantlab,quantlabDecision,quantlabExit,QUANTLAB_CANDIDATES,type QuantlabDemo} from '../src/lib/quantlab-demo';
installFileFeed();

const DATA_FILE = process.env.DATA_FILE ?? './data/paper-state.json';
const FEED_DIR=process.env.PUBLIC_FEED_DIR??'/public-feed';
const QUANTLAB_API=process.env.QUANTLAB_API_URL??'http://127.0.0.1:8788';
const STATE_DIR=dirname(DATA_FILE);
const store=new DurableStore(DATA_FILE);
const audit=new DurableAudit(join(STATE_DIR,'runner-audit.sqlite'));
const PORT = Number(process.env.PORT ?? 8787);
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:8080';
const READ_ONLY = process.env.RUNNER_READ_ONLY !== 'false';
const MAX_OPERATORS = 5;

interface RunnerState {
  learning:LearningState;
  quantlabDemo:QuantlabDemo;
  recovery?:{netAdjustmentUsd:number;missingDetailedOperations:number;[key:string]:unknown};
  forward:ForwardState;
  researchReports: {at:number;symbol:string;report:ReturnType<typeof walkForwardResearch>}[];
  team: TeamState;
  risk: { date: string; dayStart: number; peak: number };
  operations: Operation[];
  strategies: TradingStrategy[];
  assignments: Record<string, string>;
  limits: RiskLimits;
  symbol: string;
  agentIds: string[];
  automation: boolean;
  lastRunAt: number | null;
  lastError: string | null;
  evolution: EvolutionEvent[];
  notes: KnowledgeDoc[];
}

const defaults = (): RunnerState => ({
  learning:newLearning(),
  quantlabDemo:newQuantlabDemo(),
  forward:newForward(),
  researchReports: [],
  team: newTeam(),
  risk: { date: new Date().toISOString().slice(0,10), dayStart: 10000, peak: 10000 },
  operations: [],
  strategies: PLAYBOOKS.map(playbook => playbook.strategy),
  assignments: Object.fromEntries(PLAYBOOKS.map(playbook => [playbook.agentId, playbook.strategy.id])),
  limits: { ...DEFAULT_LIMITS }, symbol: 'BTCUSDT', agentIds: PLAYBOOKS.map(playbook => playbook.agentId),
  automation: false, lastRunAt: null, lastError: null, evolution: [], notes: [],
});

function parseOperation(value: unknown): Operation | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Partial<Operation>;
  if (typeof item.id !== 'string' || typeof item.agentId !== 'string' || typeof item.symbol !== 'string' || !/^[A-Z0-9]{5,20}$/.test(item.symbol)) return null;
  if (item.side !== 'LONG' && item.side !== 'SHORT') return null;
  if (item.status !== 'open' && item.status !== 'closed') return null;
  if (!(Number.isFinite(item.entry) && Number(item.entry) > 0 && Number.isFinite(item.quantity) && Number(item.quantity) > 0)) return null;
  return { ...item, simulated: true } as Operation;
}

async function load(): Promise<RunnerState> {
  const base = defaults();
  try {
    const loaded=store.load();
    if(loaded===null)throw Error('No verified wallet available; explicit initialization required');
    const saved=loaded as Partial<RunnerState>;
    validateSavedState(saved);
    if (saved.operations!.some(operation => !parseOperation(operation))) throw Error('Invalid operation in persisted ledger');
    const strategies = (saved.strategies ?? []).filter(strategy => StrategySchema.safeParse(strategy).success);
    return {
      ...base,
      learning:saved.learning?.enabled===true&&saved.learning.applied&&typeof saved.learning.applied==='object'?saved.learning:newLearning(),
      quantlabDemo:saved.quantlabDemo?.enabled===true&&Array.isArray(saved.quantlabDemo.selected)?selectQuantlab(saved.quantlabDemo,saved.team?.retired??{}):newQuantlabDemo(),
      recovery:saved.recovery,
      forward:[3,5].includes(saved.forward?.slots?.length??0)&&saved.forward.slots.every(s=>typeof s.agentId==='string'&&Number.isInteger(s.generation)&&s.generation>0&&['trend-long','trend-short','breakout','range-long','range-short'].includes(s.role))?saved.forward:base.forward,
      researchReports: Array.isArray(saved.researchReports)?saved.researchReports.slice(-10):[],
      team: saved.team?.retired && Array.isArray(saved.team.messages) ? saved.team : newTeam(),
      risk: saved.risk && [saved.risk.dayStart,saved.risk.peak].every(Number.isFinite) ? saved.risk : base.risk,
      operations: (saved.operations ?? []).map(parseOperation).filter((operation): operation is Operation => operation !== null),
      strategies: strategies.length ? strategies : base.strategies,
      assignments: { ...base.assignments, ...(saved.assignments ?? {}) },
      limits: { ...base.limits, ...(saved.limits ?? {}) },
      symbol: typeof saved.symbol === 'string' && /^[A-Z0-9]{5,20}$/.test(saved.symbol) ? saved.symbol : base.symbol,
      agentIds: Array.isArray(saved.agentIds) && saved.agentIds.every(id => typeof id === 'string') ? saved.agentIds : base.agentIds,
      automation:resumePaper(saved.automation===true,saved.forward?.enabled===true,process.env.RESUME_AUTHORIZED_PAPER==='true',READ_ONLY),
      lastRunAt: typeof saved.lastRunAt === 'number' ? saved.lastRunAt : null,
      lastError: typeof saved.lastError === 'string' ? saved.lastError : null,
      evolution: Array.isArray(saved.evolution) ? saved.evolution.slice(0, 500) : [],
      notes: Array.isArray(saved.notes) ? saved.notes.slice(0, 2000) : [],
    };
  } catch (error) {
    console.error('state_load_failed', error instanceof Error ? error.message : error);
    throw error;
  }
}

let state = await load();
let marks: Record<string, number> = {};
let quoteErrors:Record<string,string>={};
function accountOf(){const adjustment=state.recovery?.netAdjustmentUsd??0;const a=paperAccount(state.operations,marks,10000+adjustment);return {...a,realized:a.realized+adjustment,recoveryAdjustmentUsd:adjustment};}
let cycling = false;
let entryChecks:Record<string,{entry:boolean;reason:string}>={};
let rangeError:string|null=null;
const startedAt=Date.now();
audit.append('core_started',{mode:'PAPER_ONLY',automation:state.automation,operations:state.operations.length,learning:state.learning.enabled});
let lastAuditMinute=0,lastAuditOperations='';
let saveQueue = Promise.resolve();

function save() {
  const snapshot = JSON.stringify(state);
  saveQueue = saveQueue.then(async () => {
    store.save(snapshot);
  }).catch(error => {
    state.automation = false;
    state.lastError = 'Persistence failure; new entries paused; manual recovery required';
    console.error('state_save_failed', error instanceof Error ? error.message : error);
    throw error;
  });
  return saveQueue;
}

function applyConfig(body: Record<string, unknown>) {
  if (Array.isArray(body.strategies)) {
    const valid = body.strategies.filter(strategy => StrategySchema.safeParse(strategy).success) as TradingStrategy[];
    if (valid.length) {
      const byId = new Map(state.strategies.map(strategy => [strategy.id, strategy]));
      for (const strategy of valid) byId.set(strategy.id, strategy);
      state.strategies = [...byId.values()];
    }
  }
  if (body.assignments && typeof body.assignments === 'object' && !Array.isArray(body.assignments)) {
    const entries = Object.entries(body.assignments).filter((entry): entry is [string, string] => typeof entry[1] === 'string');
    state.assignments = { ...state.assignments, ...Object.fromEntries(entries) };
    state.agentIds = [...new Set([...state.agentIds, ...Object.keys(state.assignments)])];
  }
  if (Array.isArray(body.operations)) {
    const byId = new Map(state.operations.map(operation => [operation.id, operation]));
    for (const value of body.operations) {
      const operation = parseOperation(value);
      if (operation) byId.set(operation.id, operation);
    }
    state.operations = [...byId.values()].sort((a, b) => (b.openedAt ?? 0) - (a.openedAt ?? 0)).slice(0, 5000);
  }
  if (body.limits && typeof body.limits === 'object') {
    const candidate = { ...state.limits, ...body.limits } as RiskLimits;
    if ([candidate.maxOrderUsd, candidate.maxDailyLossUsd, candidate.feePct, candidate.slippagePct].every(Number.isFinite) && candidate.maxOrderUsd > 0 && candidate.maxDailyLossUsd > 0 && candidate.feePct >= 0 && candidate.feePct <= 5 && candidate.slippagePct >= 0 && candidate.slippagePct <= 5) state.limits = candidate;
  }
  if (typeof body.symbol === 'string' && /^[A-Z0-9]{5,20}$/.test(body.symbol)) state.symbol = body.symbol;
}

function strategyFor(agentId: string) {
  return state.strategies.find(strategy => strategy.id === state.assignments[agentId]) ?? state.strategies[0] ?? PLAYBOOKS[0]!.strategy;
}

async function refreshMarks() {
  const symbols = [...new Set([state.symbol,...(state.quantlabDemo.enabled?['BTCUSDT','ETHUSDT']:[]), ...state.operations.filter(operation => operation.status === 'open').map(operation => operation.symbol)])];
  const result=await collectMarks(symbols,fetchExecutionPrice);marks=result.marks;quoteErrors=result.errors;
}

async function cycle(forceEntries = false) {
  if (cycling) return;
  cycling = true;
  try {
    await refreshMarks();
    try{manageRangeExits(marks[state.symbol])}catch(error){rangeError=error instanceof Error?error.message:'Range exits unavailable'}
    const now = Date.now();
    let quantlabSignals:unknown=null;try{quantlabSignals=await Bun.file(join(FEED_DIR,'quantlab-signals.json')).json()}catch{}
    for (const operation of state.operations) {
      if (operation.status !== 'open') continue;
      const market = marks[operation.symbol];
      if (!market) continue;
      const reason = botExit(operation, market, now)??(operation.agentId.startsWith('quantlab-')?quantlabExit(quantlabSignals,operation.agentId,operation.side,operation.openedAt??now,now,operation.entryEvidence?.features?.challengerVersion):null);
      if (!reason) continue;
      Object.assign(operation, closePaper(operation, market), { status: 'closed', closedAt: now, exitReason: reason });
    }

    if (state.automation) {
      // Per-cycle diagnostics must not keep old successful signals for retired/open agents.
      entryChecks={};
      if(state.forward.enabled){
       if(state.learning.enabled){
        let report:unknown=null;try{report=await Bun.file(join(FEED_DIR,'paper-learning.json')).json()}catch{}
        const update=applyLearningModels(state.forward,state.learning,report,state.operations,state.team.retired,now);
        state.forward=update.forward;state.learning=update.learning;
        for(const event of update.events){audit.append('paper_model_applied',event);state.team.messages.push({at:now,agentId:event.agentId,kind:'paper_learning',text:`Modelo paper validado ${event.trialId.slice(0,12)} aplicado a ${event.role}; não garante lucro.`})}
       }
       const rotated=rotatePilots(state.forward,state.team.retired,now);
       state.forward={...rotated,slots:rotated.slots.map((s,i)=>state.learning.enabled&&state.learning.applied[s.role]?state.forward.slots[i]:s)};
       const pilots=learnedPilotStrategies(state.forward,state.learning,now);
       state.strategies=[...state.strategies.filter(s=>!s.id.startsWith('pilot-v2-')&&!s.id.startsWith('learned-')), ...pilots];
       state.agentIds=[...state.agentIds.filter(id=>!id.startsWith('pilot-v2-')),...state.forward.slots.map(s=>s.agentId)];
       pilots.forEach((s,i)=>state.assignments[state.forward.slots[i].agentId]=s.id);
      }
      if(state.quantlabDemo.enabled){
       state.quantlabDemo=selectQuantlab(state.quantlabDemo,state.team.retired);
       state.agentIds=[...state.agentIds.filter(id=>!id.startsWith('quantlab-')),...state.quantlabDemo.selected];
      }
      const executionIds=state.forward.enabled?state.agentIds.filter(id=>id.startsWith('pilot-v2-')||state.quantlabDemo.enabled&&state.quantlabDemo.selected.includes(id)):state.agentIds;
      let team=council(state.operations,executionIds,state.team,now);state.team=team.state;
      // Research may propose evolution; no promotion of unvalidated candidates here.
      const evolved = { library: state.strategies, assignments: state.assignments, events: [] as EvolutionEvent[] };
      if (evolved.events.length) {
        state.strategies = evolved.library; state.assignments = evolved.assignments;
        state.evolution = [...evolved.events, ...state.evolution].slice(0, 500);
        for (const e of evolved.events) console.log('strategy_switch', e.agentId, e.from, '->', e.to, e.reason);
      }
      const candles = await fetchKlines(state.symbol, '1m', 500);
      let ethCandles:Awaited<ReturnType<typeof fetchKlines>>=[];
      try{if(marks.ETHUSDT)ethCandles=await fetchKlines('ETHUSDT','1m',500)}catch{}
      let quantContext:unknown=null;
      try{quantContext=await Bun.file(join(FEED_DIR,'technical-context.json')).json()}catch{}
      if(state.quantlabDemo.enabled){
       const eligible:string[]=[];const metadata:Record<string,{symbol:string;family:string;regime:string}>={};
       for(const id of QUANTLAB_CANDIDATES){
        const last=Math.max(0,...state.operations.filter(o=>o.agentId===id).map(o=>o.closedAt??o.openedAt??0));
        const d=quantlabDecision(quantlabSignals,id,marks[id.split('-')[1]],last,now);
        const rawSignal=(quantlabSignals as any)?.signals?.find((s:any)=>s.id===id);
        metadata[id]={symbol:id.split('-')[1],family:id.split('-').slice(2).join('-'),regime:rawSignal?.regime??'unknown'};
        entryChecks[id]={entry:d.entry,reason:d.reason};
        if(d.entry&&'strategy'in d){const gate=technicalEntryGate(quantContext,d.symbol,d.strategy.side,d.strategy.takeProfitPct,state.limits.feePct,state.limits.slippagePct,now,d.regime);
         if(gate.ok)eligible.push(id);else entryChecks[id]={entry:false,reason:gate.reasons.join(' ')};}
       }
       state.quantlabDemo=scheduleQuantlab(state.quantlabDemo,state.team.retired,eligible,state.operations.filter(o=>o.agentId.startsWith('quantlab-')&&o.status==='open').map(o=>o.agentId),metadata);
       state.agentIds=[...state.agentIds.filter(id=>!id.startsWith('quantlab-')),...state.quantlabDemo.selected];
       team=council(state.operations,[...state.forward.slots.map(s=>s.agentId),...state.quantlabDemo.selected],state.team,now);state.team=team.state;
      }
      try{if(!state.quantlabDemo.enabled)rangeShadowCycle(candles,quantContext,marks[state.symbol],now);rangeError=null}catch(error){rangeError=error instanceof Error?error.message:'Range research unavailable'}
      for (const agentId of state.agentIds) {
        if(agentId.startsWith('pilot-v2-')&&!state.forward.enabled)continue;
        if(!team.active.includes(agentId)){entryChecks[agentId]={entry:false,reason:state.team.retired[agentId]?'Retirado após perdas; aguardando substituição/revalidação.':'Reserva; sem vaga de execução.'};continue;}
        const slot=state.forward.slots.find(s=>s.agentId===agentId),learned=slot&&state.learning.enabled?state.learning.applied[slot.role]:null;
        if(learned&&!validLearned(learned,now)){entryChecks[agentId]={entry:false,reason:'Modelo expirado: aguardando revalidação em dados novos.'};continue;}
        if (state.operations.filter(operation => operation.status === 'open').length >= MAX_OPERATORS){entryChecks[agentId]={entry:false,reason:'Cinco posições abertas; sem vaga adicional.'};continue;}
        if (state.operations.some(operation => operation.agentId === agentId && operation.status === 'open')){entryChecks[agentId]={entry:false,reason:'Posição já aberta; somente gerenciamento de saída.'};continue;}
        const isQuantlab=agentId.startsWith('quantlab-');
        if(isQuantlab&&!state.quantlabDemo.enabled)continue;
        const lastActivity = Math.max(0, ...state.operations.filter(o => o.agentId === agentId).map(o => o.closedAt ?? o.openedAt ?? 0));
        const candidate=isQuantlab?quantlabDecision(quantlabSignals,agentId,marks[agentId.split('-')[1]],lastActivity,now):null;
        const strategy = candidate?.entry&&'strategy'in candidate?candidate.strategy:strategyFor(agentId);
        const opportunityExposure=Object.fromEntries(['BTCUSDT','ETHUSDT'].map(symbol=>[symbol,state.operations.filter(o=>o.status==='open'&&o.symbol===symbol).reduce((n,o)=>n+o.quantity*(marks[symbol]??o.entry),0)]));
        const opportunities=agentId.startsWith('pilot-v2-')?pilotOpportunities({BTCUSDT:candles,ETHUSDT:ethCandles},marks,quantContext,strategy,lastActivity,now,state.limits.feePct,state.limits.slippagePct,opportunityExposure):null;
        const decision=isQuantlab?candidate:opportunities?{entry:Boolean(opportunities.selected),reason:opportunities.selected?.reason??opportunities.checks.map(c=>c.symbol+': '+c.reason).join(' | ')}:evaluateLatestStrategy(candles,strategy);
        entryChecks[agentId]={entry:decision?.entry??false,reason:decision&&'reason'in decision?String(decision.reason):'Sinal da estratégia histórica.'};
        if (!decision?.entry) continue;
        const symbol=candidate?.entry&&'symbol'in candidate?candidate.symbol:opportunities?.selected?.symbol??state.symbol;
        const market = marks[symbol];
        if (!market) continue;
        const settings = { ...strategySettings(strategy), notional: demoEntryNotional(strategy.notional) };
        if(!settings.notional){entryChecks[agentId]={entry:false,reason:'Valor de entrada demo inválido.'};continue;}
        if(agentId.includes('-range-')&&decision&&'targetPct'in decision&&decision.entry){settings.takeProfitPct=Number(decision.targetPct);settings.stopLossPct=Number(decision.stopPct);settings.maxMinutes=Number(decision.maxMinutes);}
        const technical=technicalEntryGate(quantContext,symbol,strategy.side,settings.takeProfitPct,state.limits.feePct,state.limits.slippagePct,now,candidate?.entry&&'regime'in candidate?candidate.regime:strategy.id.includes('-range-')?'range':'trend');
        if(!technical.ok){entryChecks[agentId]={entry:false,reason:technical.reasons.join(' ')};continue;}
        if(agentId.startsWith('pilot-v2-')&&!pilotBudgetAllows(dailyPnl(state.operations.filter(o=>o.agentId.startsWith('pilot-v2-')),marks,now))){
         entryChecks[agentId]={entry:false,reason:'Orçamento de perda experimental diário de US$3 atingido; monitoramento segue.'};continue;
        }
        if(isQuantlab&&(dailyPnl(state.operations.filter(o=>o.agentId===agentId),marks,now)<=-1||dailyPnl(state.operations.filter(o=>o.agentId.startsWith('quantlab-')),marks,now)<=-3)){
         entryChecks[agentId]={entry:false,reason:'Limite diário QuantLab: US$1 por agente ou US$3 no conjunto.'};continue;
        }
        const account = accountOf();
        const day = new Date(now).toISOString().slice(0,10);
        if(state.risk.date!==day)state.risk={...state.risk,date:day,dayStart:account.equity};
        state.risk.peak=Math.max(state.risk.peak,account.equity);
        const positions=state.operations.filter(o=>o.status==='open');
        const exposure=(items:Operation[])=>items.reduce((sum,o)=>sum+o.quantity*(marks[o.symbol]??o.entry),0);
        const portfolio=portfolioGate({equity:account.equity,cash:account.cash,dayStart:state.risk.dayStart,peak:state.risk.peak,
          gross:exposure(positions),assetExposure:exposure(positions.filter(o=>o.symbol===symbol)),positions:positions.length,notional:settings.notional});
        if(!portfolio.ok){entryChecks[agentId]={entry:false,reason:portfolio.reason};state.lastError=`${agentId}: ${portfolio.reason}`;continue;}
        const check = checkOrder({ notionalUsd: settings.notional, dailyPnlUsd: dailyPnl(state.operations, marks, now), limits: state.limits, cashUsd: account.cash - settings.notional * state.limits.feePct / 100 });
        if (!check.ok) { entryChecks[agentId]={entry:false,reason:check.reasons.join(' ')};state.lastError = `${agentId}: ${check.reasons.join(' ')}`; continue; }
        const operation: Operation = {
          id: crypto.randomUUID(), agentId, symbol, side: strategy.side, simulated: true, paperBot: true,
          status: 'open', openedAt: now, ...openPaper(market, strategy.side, settings.notional, state.limits),
          strategyId: strategy.id, strategyName: strategy.name, takeProfitPct: settings.takeProfitPct,
          stopLossPct: settings.stopLossPct, maxHoldMs: settings.maxMinutes * 60_000,
          ...(candidate?.entry&&'evidence'in candidate?{entryEvidence:candidate.evidence}:{}),
        };
        state.operations.unshift(operation);
      }
    }
    state.lastRunAt = now;
    if (!state.operations.some(operation => operation.status === 'open') || !state.lastError?.includes(':')) state.lastError = null;
    await save();
    const auditOperations=state.operations.map(o=>o.id+':'+o.status).join('|');
    if(Math.floor(now/60000)!==lastAuditMinute||auditOperations!==lastAuditOperations){audit.append('cycle',{automation:state.automation,quoteErrors,checks:entryChecks,open:state.operations.filter(o=>o.status==='open').map(o=>o.id),operations:state.operations.length,account:accountOf(),learning:state.learning});lastAuditMinute=Math.floor(now/60000);lastAuditOperations=auditOperations}
  } catch (error) {
    state.lastError = error instanceof Error ? error.message : 'Falha no ciclo; nenhum preço foi inventado.';
    state.lastRunAt = Date.now();
    await save();
  } finally { cycling = false; }
}

const headers = {
  'Access-Control-Allow-Origin': CORS_ORIGIN,
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers });
const health = () => ({ ok: true, automation: state.automation, lastRunAt: state.lastRunAt, lastError: state.lastError,quoteErrors, symbol: state.symbol, agentIds: state.agentIds,startedAt,storage:'sqlite-wal-full',storagePath:store.path,forwardExperiment:state.forward.enabled,quantlabDemo:state.quantlabDemo });

Bun.serve({
  hostname: process.env.RUNNER_HOST ?? '127.0.0.1', port: PORT,
  async fetch(request) {
    if (!allowMutation(request.method, READ_ONLY, request.headers.get('origin'), CORS_ORIGIN))
      return json({ error: 'Read-only deployment; authenticated control gateway not configured.' }, 403);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const url = new URL(request.url);
    if(request.method==='GET'&&url.pathname==='/research/challengers'){
     try{return json(await Bun.file(join(FEED_DIR,'quantlab-challengers.json')).json())}catch{return json({mode:'RESEARCH_ONLY',status:'WAITING',models:[],liveOrders:false})}
    }
    if(request.method==='GET'&&url.pathname==='/research/regime-upgrade'){
     try{return json(await Bun.file(join(FEED_DIR,'regime-research.json')).json())}catch{return json({mode:'RESEARCH_ONLY',status:'WAITING',liveOrders:false})}
    }
    if(request.method==='GET'&&url.pathname==='/operators'){
     const selected=[...state.forward.slots.map(s=>s.agentId),...(state.quantlabDemo.enabled?state.quantlabDemo.selected:[])];
     const active=state.automation?council(state.operations,selected,state.team,Date.now()).active:[];
     return json({mode:'PAPER_ONLY',totalSeats:15,maxSimultaneous:5,automation:state.automation,operators:operatorRoster(state.forward,active,state.team.retired,entryChecks,state.operations),
      sharedResearch:[{name:'Monte Carlo / bootstrap',status:'IMPLEMENTED_DIAGNOSTIC',paths:10000,executionAuthority:false},{name:'Pesquisa quântica',status:'NOT_CONNECTED_EXPERIMENTAL_PROPOSAL',executionAuthority:false}],
      qualification:'Fixed-rule experimental demo; no strategy is certified best or profitable. Slots are strategy workers, not independently trained LLMs.'});
    }
    if(request.method==='GET'&&url.pathname==='/learning'){
     let research:unknown=null;try{research=await Bun.file(join(FEED_DIR,'paper-learning.json')).json()}catch{}
     return json({mode:'PAPER_ONLY',state:state.learning,research,limits:{maxOperators:5,notionalUsd:DEMO_ENTRY_USD,noLiveOrders:true},scope:'Bounded optimization of three pilot roles; original QuantLab experiments remain separate. No LLM training.'});
    }
    if(request.method==='POST'&&url.pathname==='/paper/learning'){
     const body=await request.json() as {enabled?:boolean};if(typeof body.enabled!=='boolean')return json({error:'enabled obrigatório'},400);
     if(cycling)return json({error:'Ciclo ocupado'},409);
     state.learning.enabled=body.enabled;await save();audit.append('learning_authorization',{enabled:body.enabled});return json({mode:'PAPER_ONLY',learning:state.learning});
    }
    if(request.method==='POST'&&url.pathname==='/paper/execution-check'){
     if(cycling)return json({error:'Ciclo ocupado; tente novamente.'},409);
     if(!state.automation)return json({error:'Demo pausado; teste não retoma automação.'},409);
     if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return json({error:'JSON obrigatório.'},400);
     const body=await request.json().catch(()=>null);
     if(!body||body.confirmPaper!==true||Object.keys(body).length!==1)return json({error:'Confirme somente confirmPaper:true.'},400);
     if(cycling)return json({error:'Ciclo ocupado; tente novamente.'},409);
     cycling=true;
     try{
      const existing=state.operations.find(o=>o.agentId===EXECUTION_CHECK_ID&&Date.now()-(o.openedAt??0)<86400000);
      if(existing)return json({mode:'PAPER_ONLY',purpose:'TECHNICAL_TEST_NOT_STRATEGY',operation:existing,reused:true});
      const market=await fetchExecutionPrice('BTCUSDT');marks.BTCUSDT=market;
      const operation=executionCheck(state.operations,market,accountOf().cash,dailyPnl(state.operations,marks,Date.now()),state.limits,Date.now(),crypto.randomUUID());
      state.operations.unshift(operation);await save();
      return json({mode:'PAPER_ONLY',purpose:'TECHNICAL_TEST_NOT_STRATEGY',operation,automaticCloseAfterMs:60000});
     }catch(error){return json({error:error instanceof Error?error.message:'Teste indisponível.'},409)}
     finally{cycling=false}
    }
    if(request.method==='GET'&&url.pathname==='/ui/snapshot'){
     const now=Date.now(),ops=state.operations.map(o=>({...o,executionOwner:'backend' as const,simulated:true}));
     const ids=state.forward.enabled?[...state.forward.slots.map(s=>s.agentId),...(state.quantlabDemo.enabled?QUANTLAB_CANDIDATES:[])]:state.agentIds;
     const selected=state.forward.enabled?[...state.forward.slots.map(s=>s.agentId),...(state.quantlabDemo.enabled?state.quantlabDemo.selected:[])]:state.agentIds;
     const team=council(state.operations,selected,state.team,now),active=state.automation?team.active:[];
     const roster=runnerRoster([...ids,...state.agentIds,...(ops.some(o=>o.agentId===EXECUTION_CHECK_ID)?[EXECUTION_CHECK_ID]:[])],ops,active,Object.keys(state.team.retired),entryChecks,INITIAL_AGENTS);
     return json({schemaVersion:1,mode:'PAPER_ONLY',at:now,cycleAt:state.lastRunAt,automation:state.automation,environment:process.env.DEPLOYMENT_MODE??'NATIVE_WINDOWS_G',
      operations:ops,agents:roster,account:{...accountOf(),start:10000},limits:state.limits,marks,activeIds:active,retiredIds:Object.keys(state.team.retired),
      recordedOperations:ops.length+(state.recovery?.missingDetailedOperations??0),missingDetailedOperations:state.recovery?.missingDetailedOperations??0,lastError:state.lastError,
      learning:{enabled:state.learning.enabled,applied:Object.keys(state.learning.applied),lastCheck:state.learning.lastCheck,lastError:state.learning.lastError},
      events:state.team.messages.slice(-80).reverse().map((e,i)=>({id:`council-${e.at}-${i}`,ts:e.at,agentId:e.agentId,kind:'info',message:e.text}))});
    }
    if(request.method==='GET'&&(url.pathname==='/readiness'||url.pathname==='/architecture')){
     const now=Date.now();const read=async(name:string)=>{try{return await Bun.file(join(FEED_DIR,name)).json()}catch{return null}};
     const symbols=[...new Set([state.symbol,...(state.quantlabDemo.enabled?['BTCUSDT','ETHUSDT']:[]),...state.operations.filter(o=>o.status==='open').map(o=>o.symbol)])];
     const prices=await Promise.all(symbols.map(async s=>({name:'price:'+s,ok:snapshotFresh(await read('price-'+s+'.json'),15000,now,'observedAt')&&!quoteErrors[s],required:true})));
     const signals=await read('quantlab-signals.json'),context=await read('technical-context.json');
     const checks=[{name:'executor',ok:state.lastRunAt!==null&&now-state.lastRunAt>=0&&now-state.lastRunAt<=120000&&state.lastError===null,required:true},...prices,
      {name:'technical-context',ok:snapshotFresh(context,1200000,now),required:state.automation},
      {name:'quantlab-signals',ok:snapshotFresh(signals,180000,now),required:state.automation&&state.quantlabDemo.enabled}];
     const status=readinessOf(checks);
     if(url.pathname==='/readiness')return json({...status,at:now,mode:'PAPER_ONLY'},status.ready?200:503);
     let apiHealthy=false;try{const r=await fetch(QUANTLAB_API+'/health',{signal:AbortSignal.timeout(2000),redirect:'error'});apiHealthy=r.ok&&(await r.json()).ok===true}catch{}
     return json({at:now,...status,deployment:process.env.DEPLOYMENT_MODE??(process.platform==='win32'?'NATIVE_WINDOWS_G':'NATIVE_LINUX'),
      browserRequired:false,liveOrders:false,singleWalletWriter:true,backends:[
       {name:'Trade core',role:'Only demo executor and wallet writer',healthy:checks[0].ok},
       {name:'QuantLab adapter',role:'Research, knowledge and closed-bar signals; no broker',healthy:apiHealthy,signalsFresh:snapshotFresh(signals,180000,now)}],
      limitations:['No automatic failover between two wallet writers.','Docker health status alone does not prove trading performance or 24h uptime.']});
    }
    if(request.method==='POST'&&url.pathname==='/paper/quantlab-demo'){
     const body=await request.json() as {enabled?:boolean};if(typeof body.enabled!=='boolean')return json({error:'enabled obrigatório'},400);
     state.quantlabDemo={...selectQuantlab(state.quantlabDemo,state.team.retired),enabled:body.enabled,startedAt:state.quantlabDemo.startedAt??Date.now()};
     if(!body.enabled)state.agentIds=state.agentIds.filter(id=>!id.startsWith('quantlab-'));
     await save();return json({mode:'EXPERIMENTAL_PAPER_ONLY',...state.quantlabDemo,liveOrders:false});
    }
    if(request.method==='GET'&&url.pathname==='/paper/quantlab-demo'){
     const team=council(state.operations,QUANTLAB_CANDIDATES,state.team,Date.now());
     let signalAt:number|null=null;try{signalAt=(await Bun.file(join(FEED_DIR,'quantlab-signals.json')).json()).at}catch{}
     return json({mode:'EXPERIMENTAL_PAPER_ONLY',...state.quantlabDemo,liveOrders:false,signalAt,account:accountOf(),
      maxOperatorsTotal:5,maxQuantlabOperators:2,notionalUsd:DEMO_ENTRY_USD,dailyLossAgentUsd:1,dailyLossQuantlabUsd:3,
      monthlyTarget:{minPct:3.5,maxPct:4.5,onInitial10000Usd:{minUsd:350,maxUsd:450},guaranteed:false,status:'TARGET_ONLY_NO_FULL_MONTH_VALIDATED'},learning:'Diagnostic research and loss-based rotation; no autonomous proven strategy improvement or LLM training.',
      agents:team.scores.map(s=>({...s,status:state.team.retired[s.agentId]?'retired':state.quantlabDemo.enabled&&state.quantlabDemo.selected.includes(s.agentId)?'active':'reserve',
       open:state.operations.filter(o=>o.agentId===s.agentId&&o.status==='open').length,check:entryChecks[s.agentId]??null})),
      budgetsNote:'Saldo único compartilhado, sem criar dinheiro. Dois slots QuantLab de US$5 dentro do limite global de cinco posições. SHORT é sintético, sem empréstimo/funding modelados.'});
    }
    if(request.method==='GET'&&url.pathname==='/integrations/quantlab'){
     try{const r=await Bun.file(join(FEED_DIR,'quantlab-report.json')).json();const age=Date.now()-r.at;return json({...r,available:Number.isFinite(age)&&age>=0&&age<86400_000&&r.mode==='READ_ONLY_RESEARCH'&&r.ordersAllowed===false})}
     catch{return json({available:false,mode:'READ_ONLY_RESEARCH',ordersAllowed:false})}
    }
    if(request.method==='GET'&&url.pathname==='/integrations/quantlab/knowledge'){
     const q=(url.searchParams.get('q')??'custos risco validação').slice(0,500);
     try{const r=await fetch(QUANTLAB_API+'/knowledge?q='+encodeURIComponent(q),{signal:AbortSignal.timeout(3000),redirect:'error'});if(!r.ok)throw Error('unavailable');return json(await r.json())}
     catch{return json({available:false,results:[]})}
    }
    if(request.method==='GET'&&url.pathname==='/research/range'){
     let historical:unknown=null;try{historical=await Bun.file(join(process.cwd(),'research-output/range-validation.json')).json()}catch{}
     return json({...rangeShadowReport(marks),historical,lastError:rangeError});
    }
    if(request.method==='GET'&&url.pathname==='/entry-diagnostics'){
     const candles=await fetchKlines(state.symbol,'1m',500);let context:unknown=null;
     try{context=await Bun.file(join(FEED_DIR,'technical-context.json')).json()}catch{}
     const now=Date.now(),bars=candles.filter(c=>(c.time+60)*1000<=now),last=bars.at(-1);
     return json({at:now,symbol:state.symbol,automation:state.automation,
      explanation:'Todos os filtros precisam passar; diagnóstico não cria ordens nem relaxa limites.',
      pilots:pilotStrategies(state.forward).map(strategy=>{
       const lastActivity=Math.max(0,...state.operations.filter(o=>o.agentId===strategy.id).map(o=>o.closedAt??o.openedAt??0));
       const signal=pilotSignal(candles,strategy,lastActivity,now,state.limits.feePct,state.limits.slippagePct);
       const technical=technicalEntryGate(context,state.symbol,strategy.side,('targetPct'in signal&&signal.entry?Number(signal.targetPct):strategy.takeProfitPct),state.limits.feePct,state.limits.slippagePct,now,strategy.id.includes('-range-')?'range':'trend');
       const avg=(n:number)=>bars.slice(-n).reduce((s,c)=>s+c.close,0)/n;
       const volume=bars.slice(-20).reduce((s,c)=>s+c.volume,0)/20;
       return {agentId:strategy.id,side:strategy.side,fastPeriod:strategy.fast,slowPeriod:strategy.slow,
        signal,technical,values:{lastClose:last?.close,smaFast:avg(strategy.fast),smaSlow:avg(strategy.slow),volumeRatio:volume>0?(last?.volume??0)/volume:null},
        positionOpen:state.operations.some(o=>o.agentId===strategy.id&&o.status==='open'),retired:Boolean(state.team.retired[strategy.id])};
      })});
    }
    if(request.method==='GET'&&url.pathname==='/runtime/coverage'){
     const records:{at:number;state?:string;available?:boolean}[]=[];let invalidRecords=0;const skippedFiles:string[]=[];
     for(const day of [Date.now()-86400_000,Date.now()]){
      try{const file=Bun.file(join(FEED_DIR,'runtime-heartbeats-')+new Date(day).toISOString().slice(0,10)+'.jsonl');
       // A normal full day exceeds 3MB. Never silently drop its coverage.
       if(file.size>32000000)throw Error('Journal size limit (32MB)');
       for(const line of (await file.text()).split('\n').filter(Boolean)){
        try{records.push(JSON.parse(line))}catch{invalidRecords++}
       }
      }catch{skippedFiles.push(new Date(day).toISOString().slice(0,10))}
     }
     return json({...runtimeCoverage(records),invalidRecords,skippedFiles});
    }
    if(request.method==='GET'&&url.pathname==='/recovery')return json(state.recovery??{mode:'NONE'});
    if(request.method==='GET'&&url.pathname==='/continuity')return json({startedAt,forward:state.forward,entryChecks,
     mode:'EXPERIMENTAL_PAPER_ONLY',dailyLossBudgetUsd:3,rotationCooldownMinutes:30,liveOrders:false,
     active:council(state.operations,state.agentIds,state.team,Date.now()).active});
    if(request.method==='GET'&&url.pathname==='/runtime'){
     try{const r=await Bun.file(join(FEED_DIR,'runtime-heartbeat.json')).json();const age=Date.now()-r.at;
      return json({...r,available:r.available===true&&age>=0&&age<=180000,ageSeconds:age/1000})}catch{return json({available:false})}
    }
    if(request.method==='POST'&&url.pathname==='/paper/continuous-demo'){
     const body=await request.json() as {enabled?:boolean};if(typeof body.enabled!=='boolean')return json({error:'enabled obrigatório'},400);
     state.forward.enabled=body.enabled;
     if(!body.enabled)state.agentIds=state.agentIds.filter(id=>!id.startsWith('pilot-v2-'));
     await save();return json({forward:state.forward,ordersAllowed:'PAPER_ONLY'});
    }
    if(request.method==='GET'&&url.pathname==='/research-dashboard.js')return new Response(Bun.file(new URL('./research-dashboard.js',import.meta.url)),{headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'}});
    if(request.method==='GET'&&url.pathname==='/news')return json(await readNews());
    if(request.method==='GET'&&url.pathname==='/research/engines'){
      let liveTechnical:unknown=null;try{liveTechnical=await Bun.file(join(FEED_DIR,'technical-context.json')).json()}catch{}
      try{const r=await Bun.file(join(FEED_DIR,'quant-engines.json')).json();const age=Date.now()-r.at;
       return json({...r,liveTechnical,available:age>=0&&age<86400_000,stale:age<0||age>=86400_000,
        agentStrategies:state.agentIds.map(agentId=>({agentId,current:strategyFor(agentId),
         retired:Boolean(state.team.retired[agentId]),replacementStatus:'RESEARCH_CANDIDATES_ONLY'}))})}
      catch{return json({available:false,mode:'RESEARCH_ONLY',promotionAllowed:false})}
    }
    if(request.method==='GET'&&url.pathname==='/research/replay-comparison'){
      try{const report=await Bun.file(join(FEED_DIR,'replay-reconciliation.json')).json();const age=Date.now()-report.at;
       return json({...report,available:age>=0&&age<=21600000,ageSeconds:age/1000})}
      catch{return json({available:false,mode:'INDEPENDENT_REPLAY_RECONCILIATION',promotionAllowed:false,liveOrders:false})}
    }
    if(request.method==='GET'&&url.pathname==='/research/gpu'){
      try{const r=await Bun.file(join(FEED_DIR,'gpu-scenarios.json')).json();const age=Date.now()-r.at;return json({...r,available:age>=0&&age<=21600000})}
      catch{return json({available:false,liveOrders:false,promotionAllowed:false})}
    }
    if(request.method==='GET'&&url.pathname==='/research/diagnostics'){
      try{const report=await Bun.file(join(FEED_DIR,'research-pack.json')).json();const age=Date.now()-report.at;
       return json({...report,available:age>=0&&age<=3600000,ageSeconds:age/1000})}
      catch{return json({available:false,promotionAllowed:false,liveOrders:false})}
    }
    if(request.method==='GET'&&url.pathname==='/research/robustness'){
      try{return json(await Bun.file(join(STATE_DIR,'robustness.json')).json())}
      catch{return json({mode:'DIAGNOSTIC_ONLY',status:'WAITING',promotionAllowed:false})}
    }
    if(request.method==='GET'&&url.pathname==='/news/analysis')return json(await readNewsAI());
    if(request.method==='GET'&&url.pathname==='/execution'){
      try{return json({available:true,...estimateBook(await Bun.file(join(FEED_DIR,'book-BTCUSDT.json')).json())})}
      catch{return json({available:false,mode:'SHADOW_COST_ONLY',ordersAllowed:false})}
    }
    if(request.method==='GET'&&url.pathname==='/research/news'){
      try{return json(await Bun.file(join(STATE_DIR,'news-comparison.json')).json())}
      catch{return json({status:'COLLECTING_HISTORY',promotionAllowed:false})}
    }
    if(request.method==='GET'&&url.pathname==='/team')return json({...council(state.operations,state.agentIds,state.team,Date.now()),newsContext:await readNews(),newsAnalysis:await readNewsAI()});
    if(request.method==='GET'&&url.pathname==='/research')return json({mode:'RESEARCH_ONLY',promotionAllowed:false,reports:state.researchReports});
    if (request.method === 'GET' && url.pathname === '/dashboard') return new Response(Bun.file(new URL('./local-dashboard.html',import.meta.url)), {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) return json(health());
    if (request.method === 'GET' && url.pathname === '/orders') return json(state.operations.map(toBankOrder));
    if (request.method === 'GET' && url.pathname === '/account') {
      const account = accountOf();
      return json({ balance: account.equity, cash: account.cash, realized: account.realized, currency: 'USDT',recovery:state.recovery,detailedOperations:state.operations.length,totalRecordedOperations:state.operations.length+(state.recovery?.missingDetailedOperations??0) });
    }
    if (request.method === 'GET' && url.pathname === '/evolution') return json({ events: state.evolution, assignments: state.assignments, strategies: state.strategies });
    if (request.method === 'GET' && url.pathname === '/knowledge') {
      let imported:KnowledgeDoc[]=[];
      try{const file=await Bun.file(join(FEED_DIR,'quantlab-knowledge.json')).json();imported=file.documents.slice(0,100).map((d:any)=>({id:'quantlab-'+d.id,title:String(d.title),text:String(d.text).slice(0,2000),source:'usuário',tags:['quantlab','pesquisa','não validado'],at:file.at}))}catch{}
      const docs = [...state.notes, ...lessonsFrom(state.operations), ...BASE_CORPUS,...imported];
      return json({ total: docs.length, results: searchKnowledge(docs, url.searchParams.get('q') ?? '', 20) });
    }
    if (request.method === 'POST' && url.pathname === '/knowledge') {
      try {
        const body = await request.json() as { title?: unknown; text?: unknown; tags?: unknown };
        if (typeof body.title !== 'string' || typeof body.text !== 'string' || !body.title.trim() || body.text.length > 4000) return json({ error: 'title e text obrigatórios (até 4000 caracteres).' }, 400);
        const doc: KnowledgeDoc = { id: `u-${crypto.randomUUID()}`, title: body.title.slice(0, 120), text: body.text, source: 'usuário', at: Date.now(), tags: Array.isArray(body.tags) ? body.tags.filter((t): t is string => typeof t === 'string').slice(0, 10) : [] };
        state.notes = [doc, ...state.notes].slice(0, 2000); await save();
        return json({ ok: true, doc });
      } catch { return json({ error: 'JSON inválido.' }, 400); }
    }
    if (request.method === 'POST' && (url.pathname === '/paper/sync' || url.pathname === '/paper/automation')) {
      const length = Number(request.headers.get('content-length') ?? 0);
      if (length > 2_000_000) return json({ error: 'Payload muito grande.' }, 413);
      try {
        const body = await request.json() as Record<string, unknown>;
        applyConfig(body);
        if (url.pathname === '/paper/automation') {
          if (typeof body.enabled !== 'boolean') return json({ error: 'enabled deve ser booleano.' }, 400);
          state.automation = body.enabled;
          if (state.automation) await cycle(true); else await save();
        } else { await save(); void cycle(false); }
        return json({ ok: true, health: health(), operations: state.operations.length });
      } catch (error) { return json({ error: error instanceof Error ? error.message : 'JSON inválido.' }, 400); }
    }
    return json({ error: 'Rota não encontrada.' }, 404);
  },
});

await cycle(false);
setInterval(() => { void cycle(false); }, 5000);
let researching=false;
async function researchCycle(){
 if(researching||Date.now()-(state.researchReports.at(-1)?.at??0)<21600000)return;
 researching=true;
 try{const rows=(await fetchKlines(state.symbol,'1m',1000)).filter(c=>(c.time+60)*1000<=Date.now());
  const report=walkForwardResearch(rows,60);state.researchReports=[...state.researchReports,{at:Date.now(),symbol:state.symbol,report}].slice(-10);
  state.team.messages.push({at:Date.now(),agentId:'council',kind:'simulation_complete',text:`Walk-forward/custos 1×/2×/3× concluído para ${state.symbol}. Candidata ${report.final.selected}; sem promoção automática.`});
  state.team.messages=state.team.messages.slice(-200);await save();
 }catch(error){console.error('research_deferred',error instanceof Error?error.message:'unavailable');}finally{researching=false;}
}
setInterval(()=>void researchCycle(),60000);
let newsResearchRunning=false,lastNewsResearch=0;
async function compareNewsCycle(){
 if(newsResearchRunning||Date.now()-lastNewsResearch<1800_000)return;newsResearchRunning=true;
 try{
  const file=Bun.file(join(FEED_DIR,'news-history.jsonl'));if(await file.size>21_000_000)throw Error('History too large');
  const text=await file.text();const events=text.trim().split('\n').filter(Boolean).map(s=>JSON.parse(s));
  const rows=(await fetchKlines(state.symbol,'1m',1000)).filter(c=>(c.time+60)*1000<=Date.now());
  const report={...compareNewsFilter(rows,events,60),at:Date.now(),symbol:state.symbol};
  await Bun.write(join(STATE_DIR,'news-comparison.json.tmp'),JSON.stringify(report));
  await rename(join(STATE_DIR,'news-comparison.json.tmp'),join(STATE_DIR,'news-comparison.json'));lastNewsResearch=Date.now();
 }catch(error){console.error('news_comparison_deferred',error instanceof Error?error.message:'unavailable')}
 finally{newsResearchRunning=false}
}
setInterval(()=>void compareNewsCycle(),60000);
console.log(`paper_runner_listening port=${PORT} virtual_only=true`);
let robustnessRunning=false,lastRobustness=0;
async function robustnessCycle(){
 if(robustnessRunning||Date.now()-lastRobustness<1800_000)return;robustnessRunning=true;
 try{const report=robustnessReport(state.operations);await Bun.write(join(STATE_DIR,'robustness.json.tmp'),JSON.stringify(report));
  await rename(join(STATE_DIR,'robustness.json.tmp'),join(STATE_DIR,'robustness.json'));lastRobustness=Date.now();
 }catch(error){console.error('robustness_deferred',error instanceof Error?error.message:'unavailable')}
 finally{robustnessRunning=false}
}
setTimeout(()=>void robustnessCycle(),15000);setInterval(()=>void robustnessCycle(),60000);
