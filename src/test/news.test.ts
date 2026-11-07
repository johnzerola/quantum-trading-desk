import { describe, it, expect } from "vitest";
import { scoreSentiment, agentForNews } from "@/lib/sentiment";
import { tagCoins } from "@/lib/coins";
import { backtestSmaCross } from "@/lib/backtest";

describe("news tagging", () => {
  it("tags coins in PT and EN", () => expect(tagCoins("Bitcoin e Ethereum sobem; dólar cai")).toEqual(["BTC", "ETH", "USD"]));
  it("positive headline", () => expect(scoreSentiment("Bitcoin dispara e bate recorde").sentiment).toBe("positivo"));
  it("negative headline", () => expect(scoreSentiment("Exchange sofre hack e token despenca").sentiment).toBe("negativo"));
  it("neutral headline", () => expect(scoreSentiment("Banco central divulga ata").sentiment).toBe("neutro"));
  it("crypto news goes to the Reporter, market news to the Researcher", () => {
    expect(agentForNews("Cripto")).toBe("news");
    expect(agentForNews("Mercado")).toBe("web");
  });
});

describe("backtest", () => {
  const mk = (xs: number[]) => xs.map((c, i) => ({ time: i, open: c, high: c, low: c, close: c, volume: 1 }));
  it("rejects fast >= slow", () => expect(() => backtestSmaCross(mk(Array(50).fill(1)), 30, 10)).toThrow());
  it("buy & hold matches price change", () => {
    const xs = Array.from({ length: 60 }, (_, i) => 100 + i);
    expect(backtestSmaCross(mk(xs), 3, 10).buyHoldPct).toBeCloseTo((159 / 110 - 1) * 100);
  });
  it("down-trend after a rise yields a closed trade", () => {
    const xs = [...Array(20).fill(100), ...Array.from({ length: 20 }, (_, i) => 100 + i * 2), ...Array.from({ length: 20 }, (_, i) => 140 - i * 3)];
    expect(backtestSmaCross(mk(xs), 3, 10).trades).toBeGreaterThanOrEqual(1);
  });
});
