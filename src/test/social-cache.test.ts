import { describe, it, expect } from "vitest";
import { mergeSources } from "@/lib/social-cache";
import { matchesFilters } from "@/lib/coins";

const post = { id: "1", network: "Reddit" as const, author: "a", text: "Bitcoin sobe", link: "https://reddit.com/x", date: "2026-11-07T10:00:00Z" };

describe("community cache", () => {
  it("keeps last good posts as stale when a source fails", () => {
    const a = mergeSources({}, [{ source: "r/Bitcoin", ok: true, posts: [post] }], "T1");
    const b = mergeSources(a, [{ source: "r/Bitcoin", ok: false, posts: [] }], "T2");
    expect(b["r/Bitcoin"]).toMatchObject({ stale: true, updatedAt: "T1", posts: [post] });
  });
  it("clears stale once the source succeeds again", () => {
    const a = mergeSources({ "r/Bitcoin": { source: "r/Bitcoin", ok: false, posts: [post], updatedAt: "T1", stale: true } }, [{ source: "r/Bitcoin", ok: true, posts: [post] }], "T3");
    expect(a["r/Bitcoin"]).toMatchObject({ stale: false, updatedAt: "T3" });
  });
  it("a failure in one source does not touch another", () => {
    const a = mergeSources({}, [{ source: "A", ok: true, posts: [post] }, { source: "B", ok: true, posts: [post] }], "T1");
    const b = mergeSources(a, [{ source: "A", ok: false, posts: [] }, { source: "B", ok: true, posts: [] }], "T2");
    expect(b["B"]).toMatchObject({ stale: false, updatedAt: "T2" });
  });
  it("coin and search filters apply", () => {
    expect(matchesFilters("Bitcoin sobe", ["BTC"], "ETH", "")).toBe(false);
    expect(matchesFilters("Bitcoin sobe", ["BTC"], "BTC", "sobe")).toBe(true);
  });
});
