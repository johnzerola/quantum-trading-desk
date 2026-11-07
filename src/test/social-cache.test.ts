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
    const b = mergeSources(a, [{ source: "A", ok: false, posts: [] }, { source: "B", ok: true, posts: [post] }], "T2");
    expect(b["B"]).toMatchObject({ stale: false, updatedAt: "T2" });
  });
  it("coin and search filters apply", () => {
    expect(matchesFilters("Bitcoin sobe", ["BTC"], "ETH", "")).toBe(false);
    expect(matchesFilters("Bitcoin sobe", ["BTC"], "BTC", "sobe")).toBe(true);
  });
});

describe("community source fail → recover sequence", () => {
  const p = (id: string) => ({ ...post, id });
  const r1 = mergeSources({}, [{ source: "A", ok: true, posts: [p("a1")] }, { source: "B", ok: true, posts: [p("b1")] }], "T1");
  const r2 = mergeSources(r1, [{ source: "A", ok: false, posts: [] }, { source: "B", ok: true, posts: [p("b2")] }], "T2");
  const r3 = mergeSources(r2, [{ source: "A", ok: true, posts: [] }, { source: "B", ok: true, posts: [p("b3")] }], "T3");
  const r4 = mergeSources(r3, [{ source: "A", ok: true, posts: [p("a2")] }, { source: "B", ok: true, posts: [p("b3")] }], "T4");
  it("round 2: failed A keeps a1 as stale from T1", () => expect(r2["A"]).toMatchObject({ stale: true, updatedAt: "T1", posts: [p("a1")] }));
  it("round 2: B keeps updating", () => expect(r2["B"]).toMatchObject({ stale: false, updatedAt: "T2", posts: [p("b2")] }));
  it("round 3: A reconnects with no posts and stays stale", () => expect(r3["A"]).toMatchObject({ stale: true, updatedAt: "T1" }));
  it("round 4: fresh posts clear A's warning", () => expect(r4["A"]).toMatchObject({ stale: false, updatedAt: "T4", posts: [p("a2")] }));
});
