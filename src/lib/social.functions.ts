import { createServerFn } from "@tanstack/react-start";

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

async function reddit(sub: string): Promise<SocialPost[]> {
  const r = await fetch(`https://www.reddit.com/r/${sub}/new/.rss?limit=20`, { headers: { "User-Agent": "TradeOffice/1.0" }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(String(r.status));
  const xml = await r.text();
  return (xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? []).map((e) => ({
    id: `r-${e.match(/<id>([^<]+)<\/id>/)?.[1]}`,
    network: "Reddit" as const,
    author: `${e.match(/<name>([^<]+)<\/name>/)?.[1] ?? ""} · r/${sub}`,
    text: strip(e.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ""),
    link: e.match(/<link href="([^"]+)"/)?.[1] ?? "",
    date: e.match(/<updated>([^<]+)<\/updated>/)?.[1] ?? "",
  }));
}

export const getSocialPosts = createServerFn({ method: "GET" }).handler(async () => {
  const jobs = [
    { label: "Mastodon #bitcoin", run: () => mastodon("bitcoin") },
    { label: "Mastodon #crypto", run: () => mastodon("crypto") },
    { label: "r/CryptoCurrency", run: () => reddit("CryptoCurrency") },
    { label: "r/Bitcoin", run: () => reddit("Bitcoin") },
    { label: "r/investimentos", run: () => reddit("investimentos") },
    { label: "r/BitcoinBrasil", run: () => reddit("BitcoinBrasil") },
  ];
  const res = await Promise.allSettled(jobs.map((j) => j.run()));
  const seen = new Set<string>();
  const posts = res.flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((p) => p.text && p.link && !seen.has(p.id) && seen.add(p.id))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 40);
  return { posts, sources: jobs.map((j, i) => ({ source: j.label, ok: res[i].status === "fulfilled" })), fetchedAt: new Date().toISOString() };
});
