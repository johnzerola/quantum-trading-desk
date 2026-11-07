import { describe, it, expect } from "vitest";
import { pnlOf, scoreAgents, checkOrder, dailyPnl, paperAccount, DEFAULT_LIMITS } from "@/lib/trading";
import type { Operation } from "@/lib/agents";

const op = (o: Partial<Operation>): Operation => ({ id: "x", symbol: "BTCUSDT", side: "LONG", status: "closed", entry: 100, quantity: 1, agentId: "a", simulated: true, ...o });

describe("P&L", () => {
  it("long gains when price rises", () => expect(pnlOf(op({ exit: 110 }))).toBe(10));
  it("short gains when price falls", () => expect(pnlOf(op({ side: "SHORT", exit: 90 }))).toBe(10));
  it("uses quantity", () => expect(pnlOf(op({ exit: 110, quantity: 0.5 }))).toBe(5));
  it("open trade without price has no P&L", () => expect(pnlOf(op({ status: "open" }))).toBeNull());
});

describe("scoreboard", () => {
  const ops = [op({ id: "1", exit: 110, closedAt: 1 }), op({ id: "2", exit: 80, closedAt: 2 }), op({ id: "3", exit: 105, closedAt: 3 })];
  const [s] = scoreAgents(ops, {});
  it("win rate counts closed winners", () => expect(s!.winRate).toBeCloseTo(2 / 3));
  it("cumulative P&L", () => expect(s!.realized).toBe(-5));
  it("max drawdown is peak-to-trough of the equity curve", () => expect(s!.maxDrawdown).toBe(20));
  it("open trades add unrealized at market", () => expect(scoreAgents([op({ status: "open" })], { BTCUSDT: 103 })[0]!.total).toBe(3));
});

describe("risk gate", () => {
  it("blocks orders above max size", () => expect(checkOrder({ notionalUsd: 1001, dailyPnlUsd: 0, limits: DEFAULT_LIMITS }).ok).toBe(false));
  it("allows an order within limits", () => expect(checkOrder({ notionalUsd: 1000, dailyPnlUsd: -199, limits: DEFAULT_LIMITS }).ok).toBe(true));
  it("blocks when daily loss reaches the limit", () => expect(checkOrder({ notionalUsd: 10, dailyPnlUsd: -200, limits: DEFAULT_LIMITS }).ok).toBe(false));
  it("kill switch blocks everything", () => expect(checkOrder({ notionalUsd: 10, dailyPnlUsd: 0, limits: { ...DEFAULT_LIMITS, killSwitch: true } }).ok).toBe(false));
  it("blocks when virtual cash is insufficient", () => expect(checkOrder({ notionalUsd: 500, dailyPnlUsd: 0, limits: DEFAULT_LIMITS, cashUsd: 499 }).ok).toBe(false));
  it("daily P&L ignores trades closed before today", () => {
    const now = new Date(2026, 10, 7, 12).getTime();
    expect(dailyPnl([op({ exit: 50, closedAt: now - 86_400_000 }), op({ exit: 90, closedAt: now })], {}, now)).toBe(-10);
  });
});

describe("paper account", () => {
  it("reserves open notional and adds realized", () => {
    const a = paperAccount([op({ exit: 110 }), op({ id: "2", status: "open", entry: 200, quantity: 2 })], { BTCUSDT: 210 }, 10_000);
    expect(a.cash).toBe(10_000 + 10 - 400);
    expect(a.equity).toBe(10_000 + 10 + 20);
  });
});
