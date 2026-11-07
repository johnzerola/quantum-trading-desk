import { createServerFn } from "@tanstack/react-start";
import { afterCall, canCall, type Gate } from "./backoff";

// Free, keyless public sources (no X API credits): Mastodon hashtag timelines and Reddit RSS.
export interface SocialPost { id: string; network: "Mastodon" | "Reddit"; author: string; text: string; link: string; date: string }

const strip = (s: string) =>
  s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;|&#34;/g, '"').replace(/&#39;|&#039;/g, "'").replace(/\[link\]|\[comments\]|submitted by/g, "").replace(/\s+/g, " ").trim();

async function mastodon(tag: string): Promise<SocialPost[]> {
  const r = await fetch(`https://mastodon.social/api/v1/timelines/tag/${tag}?limit=20`, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(String(r.status));
  const js = (await r.json()) as { id: string; url: string; created_at: string; content: string; account: { acct: string } }[];
  return js.map((p) => ({ id: `m-${p.id}`, network: "Mastodon", author: `@${p.account.acct}`, text: strip(p.content).slice(0, 280), link: p.url, date: p.created_at }));
}

const SUBS = ["CryptoCurrency", "Bitcoin", "investimentos", "BitcoinBrasil"];
// One combined request for all subreddits (keyless limit is ~1 req/min), cached per server instance.
let redditCache: { posts: SocialPost[]; ok: boolean } = { posts: [], ok: false };
let redditGate: Gate = { nextAllowed: 0, failures: 0 };
let inflight: Promise<void> | null = null;

async function refreshReddit() {
  const now = Date.now();
  try {
    const r = await fetch(`https://www.reddit.com/r/${SUBS.join("+")}/new/.rss?limit=60`, {
      headers: { "User-Agent": "web:trade-office:v1.0 (public RSS reader)", Accept: "application/atom+xml" },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) {
      const reset = Number(r.headers.get("retry-after") ?? r.headers.get("x-ratelimit-reset") ?? 0);
      console.warn(`Reddit RSS ${r.status}; backing off (reset hint ${reset}s)`);
      redditGate = afterCall(redditGate, now, false, reset);
      redditCache = { ...redditCache, ok: false };
      return;
    }
    const xml = await r.text();
    const posts = (xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? []).map((e) => {
      const sub = e.match(/<category term="([^"]+)"/)?.[1] ?? "";
      return {
        id: `r-${e.match(/<id>([^<]+)<\/id>/)?.[1]}`,
        network: "Reddit" as const,
        author: `${e.match(/<name>([^<]+)<\/name>/)?.[1] ?? ""} · r/${sub}`,
        text: strip(e.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ""),
        link: e.match(/<link href="([^"]+)"/)?.[1] ?? "",
        date: e.match(/<updated>([^<]+)<\/updated>/)?.[1] ?? "",
        sub,
      };
    });
    redditGate = afterCall(redditGate, now, true);
    redditCache = { posts, ok: true };
  } catch (e) {
    console.warn("Reddit RSS error", e);
    redditGate = afterCall(redditGate, now, false);
    redditCache = { ...redditCache, ok: false };
  }
}

async function redditSources() {
  if (canCall(redditGate, Date.now())) { inflight ??= refreshReddit().finally(() => { inflight = null; }); await inflight; }
  // Within the wait window we return cached posts; client keeps them and marks stale when ok=false.
  return SUBS.map((sub) => ({
    source: `r/${sub}`,
    ok: redditCache.ok,
    posts: redditCache.ok ? redditCache.posts.filter((p) => (p as { sub?: string }).sub?.toLowerCase() === sub.toLowerCase()).map(({ sub: _s, ...p }) => p).slice(0, 15) : [],
  }));
}

export const getSocialPosts = createServerFn({ method: "GET" }).handler(async () => {
  const jobs = [
    { label: "Mastodon #bitcoin", run: () => mastodon("bitcoin") },
    { label: "Mastodon #crypto", run: () => mastodon("crypto") },
  ];
  const [res, reddit] = await Promise.all([Promise.allSettled(jobs.map((j) => j.run())), redditSources()]);
  return {
    sources: [
      ...jobs.map((j, i) => {
        const r = res[i];
        return { source: j.label, ok: r.status === "fulfilled", posts: r.status === "fulfilled" ? r.value.filter((p) => p.text && p.link).slice(0, 15) : [] };
      }),
      ...reddit,
    ],
    fetchedAt: new Date().toISOString(),
  };
});
