import type { Candle } from './market';
import type { Operation } from './agents';
import { checkOrder, closePaper, netPnlOf, openPaper, type RiskLimits } from './trading';
import { rsiSeries } from './backtest';

export type HistoricalStrategy = 'sma' | 'rsi' | 'breakout';
export interface HistoricalSettings { symbol: string; start: number; end: number; initial: number; allocationPct: number; limits: RiskLimits; strategy?: HistoricalStrategy }
export interface HistoricalTrade { operation: Operation; before: number; after: number; net: number; impactPct: number }
export interface HistoricalResult { trades: HistoricalTrade[]; curve: { time: number; equity: number }[]; initial: number; final: number; returnPct: number; maxDrawdownPct: number; blocked: number; from: number; to: number }

/** Daily SMA 5/20: decide on a closed candle, execute only at the next day's open. */
export function simulateHistory(candles: Candle[], settings: HistoricalSettings): HistoricalResult {
  if (![settings.initial, settings.allocationPct, settings.start, settings.end].every(Number.isFinite) || settings.initial <= 0 || settings.allocationPct <= 0 || settings.allocationPct > 100 || settings.start >= settings.end) throw new Error('Saldo, período ou exposição inválidos.');
  if (candles.length < 22 || candles.some((c, i) => ![c.open,c.close,c.time].every(Number.isFinite) || c.open <= 0 || c.close <= 0 || (i > 0 && c.time <= (candles[i-1]?.time ?? Infinity)))) throw new Error('Histórico insuficiente ou inválido.');
  const avg = (i: number, n: number) => candles.slice(i - n + 1, i + 1).reduce((s,c) => s+c.close,0)/n;
  const strategy = settings.strategy ?? 'sma';
  const rsi = strategy === 'rsi' ? rsiSeries(candles.map(c => c.close), 14) : [];
  const signalAt = (i: number): 'buy' | 'sell' | null => {
    if (strategy === 'sma') {
      const up = avg(i, 5) > avg(i, 20), priorUp = avg(i - 1, 5) > avg(i - 1, 20);
      return up && !priorUp ? 'buy' : !up && priorUp ? 'sell' : null;
    }
    if (strategy === 'rsi') return (rsi[i] ?? 50) < 30 ? 'buy' : (rsi[i] ?? 50) > 55 ? 'sell' : null;
    const previous = candles.slice(i - 20, i);
    const high = Math.max(...previous.map(c => c.high)), low = Math.min(...candles.slice(i - 10, i).map(c => c.low));
    return (candles[i]?.close ?? 0) > high ? 'buy' : (candles[i]?.close ?? Infinity) < low ? 'sell' : null;
  };
  let balance = settings.initial, peak = balance, drawdown = 0, blocked = 0;
  let position: Operation | null = null;
  let before = balance;
  const trades: HistoricalTrade[] = [], curve: HistoricalResult['curve'] = [];
  const close = (price: number, time: number, reason: string) => {
    if (!position) return;
    const operation: Operation = { ...position, ...closePaper(position, price), status:'closed', closedAt:time*1000, exitReason:reason };
    const net = netPnlOf(operation) ?? 0;
    balance += net;
    trades.push({ operation, before, after:balance, net, impactPct:net/before*100 });
    position = null;
  };
  for (let i=strategy === 'sma' ? 21 : 61;i<candles.length;i++) {
    const candle = candles[i]; if (!candle) continue;
    const time = candle.time*1000;
    if (time < settings.start || time >= settings.end) continue;
    const signal = signalAt(i - 1);
    let dayPnl = 0;
    if (signal === 'sell' && position) { const oldBalance=balance; close(candle.open,candle.time,'Sinal de saída'); dayPnl=balance-oldBalance; }
    if (signal === 'buy' && !position) {
      const notional = Math.min(balance*settings.allocationPct/100, settings.limits.maxOrderUsd);
      const risk = checkOrder({notionalUsd:notional,dailyPnlUsd:dayPnl,limits:settings.limits,cashUsd:balance-notional*settings.limits.feePct/100});
      if (risk.ok) {
        before=balance;
        position={ id:`historical-${time}`,agentId:'exec',symbol:settings.symbol,side:'LONG',status:'open',simulated:true,openedAt:time,...openPaper(candle.open,'LONG',notional,settings.limits) };
      } else blocked++;
    }
    const equity=balance+(position?(netPnlOf(position,candle.close)??0):0);
    peak=Math.max(peak,equity);drawdown=Math.max(drawdown,(peak-equity)/peak*100);
    curve.push({time:candle.time,equity});
  }
  const finalPoint=curve.at(-1), finalCandle=candles.find(c=>c.time===finalPoint?.time);
  if (!finalPoint || !finalCandle) throw new Error('Sem candles no período escolhido.');
  close(finalCandle.close,finalCandle.time+86400-1,'Fim do período');
  finalPoint.equity=balance;
  peak=Math.max(peak,balance);drawdown=Math.max(drawdown,(peak-balance)/peak*100);
  return {trades,curve,initial:settings.initial,final:balance,returnPct:(balance/settings.initial-1)*100,maxDrawdownPct:drawdown,blocked,from:curve[0]?.time??0,to:finalPoint.time};
}

/** Sequential keyless Binance daily pages; max five years, abortable and never synthetic. */
export async function loadHistory(symbol: string, start: number, end: number, signal: AbortSignal): Promise<Candle[]> {
  if (!(end>start) || end-start>366*5*86400000) throw new Error('Escolha até cinco anos de histórico.');
  const candles: Candle[]=[];
  let cursor=start-30*86400000;
  while(cursor<end) {
    const res=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=1d&startTime=${cursor}&endTime=${end-1}&limit=1000`,{signal});
    if (!res.ok) throw new Error(`Histórico Binance indisponível (${res.status}). Tente novamente.`);
    const rows=await res.json() as (string|number)[][];
    if (!rows.length) break;
    for(const r of rows) candles.push({time:Number(r[0])/1000,open:Number(r[1]),high:Number(r[2]),low:Number(r[3]),close:Number(r[4]),volume:Number(r[5])});
    const last=candles.at(-1);if(!last)break;
    const next=last.time*1000+86400000;if(next<=cursor)break;cursor=next;
  }
  return candles;
}