/** Local observer only. Does not start the Bun runner or submit orders. */
import { translateTradeAI, type TradeAISnapshot } from '../src/lib/tradeai-contract';
const origin = process.env.APP_ORIGIN ?? 'http://localhost:8080';
let snapshot: ReturnType<typeof translateTradeAI> | null = null;
let error: string | null = 'Awaiting TradeAI';
const clients = new Set<any>();
const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET,OPTIONS' };
async function collect() {
  try {
    const r = await fetch('http://127.0.0.1:8765/api/minute', { signal: AbortSignal.timeout(8000), redirect: 'error' });
    if (!r.ok) throw Error('Upstream HTTP ' + r.status);
    snapshot = translateTradeAI(await r.json() as TradeAISnapshot); error = null;
    for (const ws of clients) {
      for (const id of snapshot.health.agentIds) ws.send(JSON.stringify({ type: 'agent_upsert', agent: {
        id, name: id, role: 'TradeAI · PAPER_ONLY', emoji: '🤖', status: snapshot.operations.some(o => o.agentId === id && o.status === 'open') ? 'trading' : 'idle', task: 'Observação do executor TradeAI', hits: 0, misses: 0 } }));
      for (const operation of snapshot.operations) ws.send(JSON.stringify({ type: 'operation', operation }));
    }
  } catch { error = 'TradeAI unavailable; no current snapshot'; for (const ws of clients) ws.close(1013, 'Upstream unavailable'); }
}
const server = Bun.serve({ hostname: '127.0.0.1', port: 8788,
  async fetch(request, server) {
    const path = new URL(request.url).pathname;
    if (request.headers.get('origin') && request.headers.get('origin') !== origin) return new Response('Origin denied', { status: 403 });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'GET') return Response.json({ error: 'Observer is read-only; use TradeAI controls' }, { status: 405, headers });
    if (path === '/ws') { if (error) return new Response('Upstream unavailable', { status: 503 }); if (server.upgrade(request, { data: {} })) return; }
    if (error || !snapshot) return Response.json({ ok: false, error }, { status: 503, headers });
    const body = path === '/health' ? snapshot.health : path === '/account' ? snapshot.account : path === '/orders' ? snapshot.operations : null;
    return Response.json(body ?? { error: 'Not found' }, { status: body ? 200 : 404, headers });
  }, websocket: { open(ws) { clients.add(ws); void collect(); }, close(ws) { clients.delete(ws); } }
});
await collect();setInterval(collect,10000);
console.log(`tradeai_observer port=${server.port} read_only=true`);
