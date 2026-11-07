import { describe, expect, it } from "vitest";
import { backtestBreakout, backtestRsi, rsiSeries } from "@/lib/backtest";
import type { Candle } from "@/lib/market";

const mk = (closes: number[]): Candle[] => closes.map((c, i) => ({ time: i, open: c, high: c, low: c, close: c, volume: 1 }));

describe("estratégias extras", () => {
  it("RSI is 100 when price only rises", () => expect(rsiSeries([1, 2, 3, 4, 5, 6], 3)[5]).toBe(100));
  it("RSI is 0 when price only falls", () => expect(rsiSeries([6, 5, 4, 3, 2, 1], 3)[5]).toBe(0));
  it("breakout buys a rally and profits", () => {
    const r = backtestBreakout(mk([...Array(25).fill(100), 101, 105, 110, 120, 130]), 20, 0);
    expect(r.trades).toBe(1); expect(r.returnPct).toBeGreaterThan(20);
  });
  it("RSI strategy rejects inverted levels", () => expect(() => backtestRsi(mk(Array(40).fill(1)), 14, 60, 40)).toThrow());
  it("flat market makes no trades", () => expect(backtestBreakout(mk(Array(40).fill(100)), 20, 0).trades).toBe(0));
});
