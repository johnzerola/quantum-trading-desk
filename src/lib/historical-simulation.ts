import type { Candle } from './market';
import type { Operation } from './agents';
import { checkOrder, closePaper, netPnlOf, openPaper, type RiskLimits } from './trading';
import { createStrategyEvaluator, legacyStrategy, strategyWarmup, type TradingStrategy } from './strategies';

export type HistoricalStrategy = 'sma' | 'rsi' | 'breakout';
export interface HistoricalSettings { symbol: string; start: number; end: number; initial: number; allocationPct: number; limits: RiskLimits; strategy?: HistoricalStrategy | TradingStrategy; agentId?: string }
export interface HistoricalTrade { operation: Operation; before: number; after: number; net: number; impactPct: number }
export interface HistoricalResult { trades: HistoricalTrade[]; curve: { time: number; equity: number }[]; initial: number; final: number; returnPct: number; maxDrawdownPct: number; blocked: number; from: number; to: number }

/** Market price whose slipped/fee-paid close reaches the requested net return over entry notional. */
export function marketForNetPct(op: Operation, targetPct: number): number {
  const target = op.entry * op.quantity * targetPct / 100;
  const slip = (op.slippagePct ?? 0) / 100, fee = (op.feePct ?? 0) / 100;
  if (op.side === 'LONG') return (op.entry * op.quantity + (op.feeIn ?? 0) + target) / (op.quantity * (1 - slip) * (1 - fee));
  return (op.entry * op.quantity - (op.feeIn ?? 0) - target) / (op.quantity * (1 + slip) * (1 + fee));
}

/** Closed daily candles decide next-open fills; intraday stops are conservative (stop before target). */
export function simulateHistory(candles: Candle[], settings: HistoricalSettings): HistoricalResult {
  if (![settings.initial, settings.allocationPct, settings.start, settings.end].every(Number.isFinite) || settings.initial <= 0 || settings.allocationPct <= 0 || settings.allocationPct > 100 || settings.start >= settings.end) throw new Error('Saldo, período ou exposição inválidos.');
  if (candles.length < 22 || candles.some((c, i) => ![c.open,c.high,c.low,c.close,c.time].every(Number.isFinite) || c.open <= 0 || c.close <= 0 || c.high < Math.max(c.open,c.close) || c.low > Math.min(c.open,c.close) || (i > 0 && c.time <= (candles[i-1]?.time ?? Infinity)))) throw new Error('Histórico insuficiente ou inválido.');
  const strategy = typeof settings.strategy === 'object' ? settings.strategy : legacyStrategy(settings.strategy ?? 'sma');
  const evaluator = createStrategyEvaluator(candles, strategy);
  const agentId = settings.agentId ?? 'exec';
  let balance = settings.initial, peak = balance, drawdown = 0, blocked = 0;
  let position: Operation | null = null, before = balance;
  const trades: HistoricalTrade[] = [], curve: HistoricalResult['curve'] = [];
  const close = (price: number, time: number, reason: string) => {
    if (!position) return 0;
    const operation: Operation = { ...position, ...closePaper(position, price), status:'closed', closedAt:time*1000, exitReason:reason };
    const net = netPnlOf(operation) ?? 0;
    balance += net;
    trades.push({ operation, before, after:balance, net, impactPct:net/before*100 });
    position = null;
    return net;
  };
  const first = typeof settings.strategy === 'object' ? Math.max(21, strategyWarmup(strategy)) : (settings.strategy === 'sma' || settings.strategy === undefined ? 21 : 61);
  for (let i=first;i<candles.length;i++) {
    const candle = candles[i]; if (!candle) continue;
    const time = candle.time*1000;
    if (time < settings.start || time >= settings.end) continue;
    const decision = evaluator(i - 1);
    let dayPnl = 0;
    if (position) {
      const maxHold = position.maxHoldMs ?? strategy.maxMinutes * 60_000;
      if ((position.openedAt ?? 0) + maxHold <= time) dayPnl += close(candle.open,candle.time,'Tempo máximo');
      else if (decision.exit) dayPnl += close(candle.open,candle.time,'Sinal de saída');
    }
    if (decision.entry && !position) {
      const notional = Math.min(balance*settings.allocationPct/100, settings.limits.maxOrderUsd);
      const risk = checkOrder({notionalUsd:notional,dailyPnlUsd:dayPnl,limits:settings.limits,cashUsd:balance-notional*settings.limits.feePct/100});
      if (risk.ok) {
        before=balance;
        position={ id:`historical-${agentId}-${time}`,agentId,strategyId:strategy.id,strategyName:strategy.name,symbol:settings.symbol,side:strategy.side,status:'open',simulated:true,paperBot:true,openedAt:time,...openPaper(candle.open,strategy.side,notional,settings.limits),takeProfitPct:strategy.takeProfitPct,stopLossPct:strategy.stopLossPct,maxHoldMs:strategy.maxMinutes*60_000 };
      } else blocked++;
    }
    if (position) {
      const stop = marketForNetPct(position,-(position.stopLossPct ?? strategy.stopLossPct));
      const target = marketForNetPct(position,position.takeProfitPct ?? strategy.takeProfitPct);
      const stopped = position.side === 'LONG' ? candle.low <= stop : candle.high >= stop;
      const targeted = position.side === 'LONG' ? candle.high >= target : candle.low <= target;
      if (stopped) dayPnl += close(stop,candle.time,'Stop de perda');
      else if (targeted) dayPnl += close(target,candle.time,'Meta de ganho');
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
