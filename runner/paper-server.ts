import { mkdir, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Operation } from '../src/lib/agents';
import { PLAYBOOKS } from '../src/lib/agent-playbooks';
import { fetchExecutionPrice, fetchKlines } from '../src/lib/market';
import { botExit, shouldReenter } from '../src/lib/paper-bot';
import { evaluateLatestStrategy, StrategySchema, strategySettings, type TradingStrategy } from '../src/lib/strategies';
import { checkOrder, closePaper, dailyPnl, DEFAULT_LIMITS, openPaper, paperAccount, type RiskLimits } from '../src/lib/trading';
import { toBankOrder } from '../src/lib/bank-sync';
import { evolveTeam, type EvolutionEvent } from '../src/lib/strategy-evolution';
import { BASE_CORPUS, lessonsFrom, searchKnowledge, type KnowledgeDoc } from '../src/lib/knowledge-rag';

const DATA_FILE = process.env.DATA_FILE ?? './data/paper-state.json';
const PORT = Number(process.env.PORT ?? 8787);
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? '*';

interface RunnerState {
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
    const file = Bun.file(DATA_FILE);
    if (!(await file.exists())) return base;
    const saved = await file.json() as Partial<RunnerState>;
    const strategies = (saved.strategies ?? []).filter(strategy => StrategySchema.safeParse(strategy).success);
    return {
      ...base,
      operations: (saved.operations ?? []).map(parseOperation).filter((operation): operation is Operation => operation !== null),
      strategies: strategies.length ? strategies : base.strategies,
      assignments: { ...base.assignments, ...(saved.assignments ?? {}) },
      limits: { ...base.limits, ...(saved.limits ?? {}) },
      symbol: typeof saved.symbol === 'string' && /^[A-Z0-9]{5,20}$/.test(saved.symbol) ? saved.symbol : base.symbol,
      agentIds: Array.isArray(saved.agentIds) && saved.agentIds.every(id => typeof id === 'string') ? saved.agentIds : base.agentIds,
      automation: saved.automation === true,
      lastRunAt: typeof saved.lastRunAt === 'number' ? saved.lastRunAt : null,
      lastError: typeof saved.lastError === 'string' ? saved.lastError : null,
      evolution: Array.isArray(saved.evolution) ? saved.evolution.slice(0, 500) : [],
      notes: Array.isArray(saved.notes) ? saved.notes.slice(0, 2000) : [],
    };
  } catch (error) {
    console.error('state_load_failed', error instanceof Error ? error.message : error);
    return base;
  }
}

let state = await load();
let marks: Record<string, number> = {};
let cycling = false;
let saveQueue = Promise.resolve();

function save() {
  const snapshot = JSON.stringify(state);
  saveQueue = saveQueue.then(async () => {
    await mkdir(dirname(DATA_FILE), { recursive: true });
    const temporary = `${DATA_FILE}.tmp`;
    await Bun.write(temporary, snapshot);
    await rename(temporary, DATA_FILE);
  }).catch(error => console.error('state_save_failed', error instanceof Error ? error.message : error));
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
  const symbols = [...new Set([state.symbol, ...state.operations.filter(operation => operation.status === 'open').map(operation => operation.symbol)])];
  const prices = await Promise.all(symbols.map(async symbol => [symbol, await fetchExecutionPrice(symbol)] as const));
  marks = { ...marks, ...Object.fromEntries(prices) };
}

async function cycle(forceEntries = false) {
  if (cycling) return;
  cycling = true;
  try {
    await refreshMarks();
    const now = Date.now();
    for (const operation of state.operations) {
      if (operation.status !== 'open') continue;
      const market = marks[operation.symbol];
      if (!market) continue;
      const reason = botExit(operation, market, now);
      if (!reason) continue;
      Object.assign(operation, closePaper(operation, market), { status: 'closed', closedAt: now, exitReason: reason });
    }

    if (state.automation) {
      const evolved = evolveTeam(state.operations, state.strategies, state.assignments, state.agentIds, now);
      if (evolved.events.length) {
        state.strategies = evolved.library; state.assignments = evolved.assignments;
        state.evolution = [...evolved.events, ...state.evolution].slice(0, 500);
        for (const e of evolved.events) console.log('strategy_switch', e.agentId, e.from, '->', e.to, e.reason);
      }
      const candles = forceEntries ? [] : await fetchKlines(state.symbol, '1m', 500);
      for (const agentId of state.agentIds) {
        if (state.operations.some(operation => operation.agentId === agentId && operation.status === 'open')) continue;
        const strategy = strategyFor(agentId);
        const decision = forceEntries ? { entry: true, exit: false } : evaluateLatestStrategy(candles, strategy);
        const lastActivity = Math.max(0, ...state.operations.filter(o => o.agentId === agentId).map(o => o.closedAt ?? o.openedAt ?? 0));
        // Continuous mode: no signal (or not enough candles) never parks the agent; it re-enters after the idle pause.
        if (!decision?.entry && !shouldReenter(lastActivity, now)) continue;
        const market = marks[state.symbol];
        if (!market) continue;
        const settings = strategySettings(strategy);
        const account = paperAccount(state.operations, marks);
        const check = checkOrder({ notionalUsd: settings.notional, dailyPnlUsd: dailyPnl(state.operations, marks, now), limits: state.limits, cashUsd: account.cash - settings.notional * state.limits.feePct / 100 });
        if (!check.ok) { state.lastError = `${agentId}: ${check.reasons.join(' ')}`; continue; }
        const operation: Operation = {
          id: crypto.randomUUID(), agentId, symbol: state.symbol, side: strategy.side, simulated: true, paperBot: true,
          status: 'open', openedAt: now, ...openPaper(market, strategy.side, settings.notional, state.limits),
          strategyId: strategy.id, strategyName: strategy.name, takeProfitPct: settings.takeProfitPct,
          stopLossPct: settings.stopLossPct, maxHoldMs: settings.maxMinutes * 60_000,
        };
        state.operations.unshift(operation);
      }
    }
    state.lastRunAt = now;
    if (!state.operations.some(operation => operation.status === 'open') || !state.lastError?.includes(':')) state.lastError = null;
    await save();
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
const health = () => ({ ok: true, automation: state.automation, lastRunAt: state.lastRunAt, lastError: state.lastError, symbol: state.symbol, agentIds: state.agentIds });

Bun.serve({
  hostname: '0.0.0.0', port: PORT,
  async fetch(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const url = new URL(request.url);
    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) return json(health());
    if (request.method === 'GET' && url.pathname === '/orders') return json(state.operations.map(toBankOrder));
    if (request.method === 'GET' && url.pathname === '/account') {
      const account = paperAccount(state.operations, marks);
      return json({ balance: account.equity, cash: account.cash, realized: account.realized, currency: 'USDT' });
    }
    if (request.method === 'GET' && url.pathname === '/evolution') return json({ events: state.evolution, assignments: state.assignments, strategies: state.strategies });
    if (request.method === 'GET' && url.pathname === '/knowledge') {
      const docs = [...state.notes, ...lessonsFrom(state.operations), ...BASE_CORPUS];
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
console.log(`paper_runner_listening port=${PORT} virtual_only=true`);
