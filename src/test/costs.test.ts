import { describe, expect, it } from "vitest";
import { checkOrder, closePaper, DEFAULT_LIMITS, fillPrice, netPnlOf, openPaper, paperAccount, pnlOf, scoreAgents } from "@/lib/trading";
import { backtestSmaCross } from "@/lib/backtest";
import type { Operation } from "@/lib/agents";
import type { Candle } from "@/lib/market";

const costs = { feePct: 0.1, slippagePct: 0.05 };
const op = (side: "LONG" | "SHORT", mkt: number): Operation => ({ id: "x", symbol: "BTCUSDT", side, status: "open", agentId: "a", simulated: true, ...openPaper(mkt, side, 1000, costs) });

describe("taxas e slippage", () => {
  it("LONG buys above market", () => expect(fillPrice(100, "LONG", "open", 0.05)).toBeCloseTo(100.05));
  it("SHORT sells below market on open", () => expect(fillPrice(100, "SHORT", "open", 0.05)).toBeCloseTo(99.95));
  it("SHORT buys back above market on close", () => expect(fillPrice(100, "SHORT", "close", 0.05)).toBeCloseTo(100.05));
  it("entry fee is 0.1% of notional", () => expect(op("LONG", 100).feeIn).toBeCloseTo(1));
  it("SHORT profits when price falls, net of costs", () => {
    const o = op("SHORT", 100); const c = { ...o, ...closePaper(o, 90), status: "closed" as const };
    expect(pnlOf(c)!).toBeGreaterThan(netPnlOf(c)!);
    expect(netPnlOf(c)!).toBeCloseTo(pnlOf(c)! - c.feeIn! - c.feeOut!);
    expect(netPnlOf(c)!).toBeGreaterThan(95);
  });
  it("round trip at same price loses only costs", () => {
    const o = op("LONG", 100); const c = { ...o, ...closePaper(o, 100), status: "closed" as const };
    expect(netPnlOf(c)!).toBeCloseTo(-3, 0); // ~1 slippage + ~2 fees on 1000 USDT
  });
  it("open position net matches what closing now would give", () => {
    const o = op("LONG", 100); const c = { ...o, ...closePaper(o, 105), status: "closed" as const };
    expect(netPnlOf(o, 105)).toBeCloseTo(netPnlOf(c)!);
  });
  it("account and scoreboard use net P&L", () => {
    const o = op("SHORT", 100); const c = { ...o, ...closePaper(o, 100), status: "closed" as const, closedAt: Date.now() };
    const a = paperAccount([c], {});
    expect(a.realized).toBeCloseTo(netPnlOf(c)!); expect(a.equity).toBeCloseTo(10_000 + netPnlOf(c)!);
    expect(scoreAgents([c], {})[0]!.wins).toBe(0);
  });
  it("cash pays the entry fee while open", () => expect(paperAccount([op("LONG", 100)], {}).cash).toBeCloseTo(10_000 - 1000 - 1));
  it("default costs are 0.1% fee and 0.05% slippage", () => expect([DEFAULT_LIMITS.feePct, DEFAULT_LIMITS.slippagePct]).toEqual([0.1, 0.05]));
  it("daily loss gate blocks once net loss reaches limit", () => expect(checkOrder({ notionalUsd: 10, dailyPnlUsd: -3, limits: { ...DEFAULT_LIMITS, maxDailyLossUsd: 2 } }).ok).toBe(false));
  it("backtest slippage lowers the return", () => {
    const k: Candle[] = Array.from({ length: 120 }, (_, i) => { const c = 100 + 10 * Math.sin(i / 6); return { time: i, open: c, high: c, low: c, close: c, volume: 1 }; });
    expect(backtestSmaCross(k, 3, 8, 0.1, 0.5).returnPct).toBeLessThan(backtestSmaCross(k, 3, 8, 0.1, 0).returnPct);
  });
});
