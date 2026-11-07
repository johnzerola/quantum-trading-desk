// One shared Binance miniTicker WebSocket for every live price on screen (tape, wallet, marks).
// Browser-only; free and keyless. Subscribers are notified at most ~4x/second to keep the UI smooth.
export const TAPE = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT", "DOGEUSDT", "ADAUSDT", "AVAXUSDT", "LINKUSDT", "DOTUSDT", "TRXUSDT", "LTCUSDT", "TONUSDT", "SUIUSDT", "PEPEUSDT", "NEARUSDT"] as const;

export interface LivePrice { symbol: string; price: number; open: number; changePct: number; at: number }
export type LiveState = { prices: Record<string, LivePrice>; live: boolean; updatedAt: number | null };

let state: LiveState = { prices: {}, live: false, updatedAt: null };
const subs = new Set<(s: LiveState) => void>();
let ws: WebSocket | null = null;
let retry = 0;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let started = false;

const emit = () => { flushTimer = null; state = { ...state, prices: { ...state.prices } }; subs.forEach((f) => f(state)); };
const schedule = () => { if (!flushTimer) flushTimer = setTimeout(emit, 250); };

function put(symbol: string, price: number, open: number) {
  if (!(price > 0)) return;
  state.prices[symbol] = { symbol, price, open, changePct: open ? (price / open - 1) * 100 : 0, at: Date.now() };
  state.updatedAt = Date.now();
}

async function snapshot() {
  try {
    const q = encodeURIComponent(JSON.stringify(TAPE));
    const r = await fetch(`https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${q}`);
    if (!r.ok) return;
    for (const t of (await r.json()) as { symbol: string; lastPrice: string; openPrice: string }[]) put(t.symbol, +t.lastPrice, +t.openPrice);
    schedule();
  } catch { /* stream will fill in */ }
}

function connect() {
  if (typeof window === "undefined") return;
  const streams = TAPE.map((s) => `${s.toLowerCase()}@miniTicker`).join("/");
  ws = new WebSocket(`wss://stream.binance.com:9443/stream?streams=${streams}`);
  ws.onmessage = (e) => {
    const d = JSON.parse(e.data as string)?.data as { s: string; c: string; o: string } | undefined;
    if (!d) return;
    retry = 0;
    put(d.s, +d.c, +d.o);
    if (!state.live) state.live = true;
    schedule();
  };
  ws.onclose = () => {
    ws = null; state.live = false; schedule();
    if (!subs.size) { started = false; return; }
    setTimeout(connect, Math.min(30_000, 1000 * 2 ** retry++));
  };
}

export function subscribeLive(fn: (s: LiveState) => void) {
  subs.add(fn);
  fn(state);
  if (!started) { started = true; snapshot(); connect(); }
  return () => { subs.delete(fn); if (!subs.size && ws) ws.close(); };
}
