import { TAPE } from "./live-prices";
export const SYMBOLS = TAPE;
export type Interval = "1m" | "15m" | "1h" | "4h" | "1d";

export interface Candle { time: number; open: number; high: number; low: number; close: number; volume: number }

// Binance public market data (gratuito, sem chave)
// Short-lived cache so returning to a screen redraws charts instantly; the live stream then takes over.
const klineCache = new Map<string, { at: number; p: Promise<Candle[]> }>();
export function fetchKlines(symbol: string, interval: Interval, limit = 300): Promise<Candle[]> {
  const key = `${symbol}:${interval}:${limit}`;
  const hit = klineCache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.p;
  const p = loadKlines(symbol, interval, limit);
  klineCache.set(key, { at: Date.now(), p });
  p.catch(() => klineCache.delete(key));
  return p;
}
async function loadKlines(symbol: string, interval: Interval, limit: number): Promise<Candle[]> {
  const res = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`);
  if (!res.ok) throw new Error("Falha ao buscar candles");
  const raw = (await res.json()) as (string | number)[][];
  return raw.map((k) => ({
    time: Math.floor(Number(k[0]) / 1000),
    open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5],
  }));
}

export interface Ticker { symbol: string; lastPrice: string; priceChangePercent: string }
/** Fresh execution quote; never use a stale screen mark for a virtual fill. */
export async function fetchExecutionPrice(symbol: string): Promise<number> {
  const res = await fetch(`https://data-api.binance.vision/api/v3/ticker/price?symbol=${encodeURIComponent(symbol)}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('Preço de execução indisponível; nenhuma operação realizada.');
  const data = await res.json() as { price?: string };
  const price = Number(data.price);
  if (!Number.isFinite(price) || price <= 0) throw new Error('Preço inválido; nenhuma operação realizada.');
  return price;
}
export async function fetchTickers(): Promise<Ticker[]> {
  const q = encodeURIComponent(JSON.stringify(SYMBOLS));
  const res = await fetch(`https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${q}`);
  if (!res.ok) throw new Error("Falha ao buscar tickers");
  return res.json();
}

export function klineStream(symbol: string, interval: Interval) {
  const s = symbol.toLowerCase();
  return `wss://stream.binance.com:9443/stream?streams=${s}@kline_${interval}/${s}@aggTrade`;
}

export const fmt = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: n >= 1000 ? 2 : n !== 0 && Math.abs(n) < 0.001 ? 10 : 4 });
