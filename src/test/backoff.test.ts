import { describe, it, expect } from "vitest";
import { afterCall, canCall, MIN_INTERVAL_MS, MAX_BACKOFF_MS } from "@/lib/backoff";

describe("reddit backoff", () => {
  const g0 = { nextAllowed: 0, failures: 0 };
  it("success waits at least 90s before the next call", () => {
    const g = afterCall(g0, 1000, true);
    expect(canCall(g, 1000 + MIN_INTERVAL_MS - 1)).toBe(false);
    expect(canCall(g, 1000 + MIN_INTERVAL_MS)).toBe(true);
  });
  it("each failure doubles the wait", () => {
    const g1 = afterCall(g0, 0, false), g2 = afterCall(g1, 0, false);
    expect(g1.nextAllowed).toBe(90_000);
    expect(g2.nextAllowed).toBe(180_000);
  });
  it("wait is capped at 15 minutes", () => {
    let g = g0; for (let i = 0; i < 20; i++) g = afterCall(g, 0, false);
    expect(g.nextAllowed).toBe(MAX_BACKOFF_MS);
  });
  it("honours a longer server reset hint", () => expect(afterCall(g0, 0, false, 300).nextAllowed).toBe(300_000));
  it("success resets failures", () => expect(afterCall({ nextAllowed: 0, failures: 5 }, 0, true).failures).toBe(0));
});
