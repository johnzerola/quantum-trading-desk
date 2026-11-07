import { createServerFn } from "@tanstack/react-start";

export interface NewsItem { title: string; link: string; source: string; date: string; summary: string; image: string | null; coins: string[] }
export interface SourceStatus { source: string; ok: boolean; count: number }

const FEEDS = [
  { source: "CoinDesk", url: "https://www.coindesk.com/arc/outboundfeeds/rss/" },
  { source: "Cointelegraph", url: "https://cointelegraph.com/rss" },
  { source: "Decrypt", url: "https://decrypt.co/feed" },
  { source: "Bitcoin Magazine", url: "https://bitcoinmagazine.com/feed" },
  { source: "CryptoSlate", url: "https://cryptoslate.com/feed/" },
];

const COINS: [string, RegExp][] = [
  ["BTC", /\b(bitcoin|btc)\b/i], ["ETH", /\b(ethereum|ether|eth)\b/i], ["SOL", /\b(solana|sol)\b/i],
  ["XRP", /\b(xrp|ripple)\b/i], ["BNB", /\b(bnb|binance coin)\b/i], ["DOGE", /\b(dogecoin|doge)\b/i],
];

const clean = (s: string) =>
  s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&#039;|&#8217;/g, "'")
    .replace(/&quot;|&#8220;|&#8221;/g, '"').replace(/&nbsp;|&#160;/g, " ").replace(/&#8230;|\[&#8230;\]/g, "…").replace(/\s+/g, " ").trim();

const tag = (it: string, name: string) => it.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? "";

export const getCryptoNews = createServerFn({ method: "GET" }).handler(async () => {
  const results = await Promise.allSettled(
    FEEDS.map(async (f) => {
      const res = await fetch(f.url, { headers: { "User-Agent": "Mozilla/5.0 TradeOffice" }, signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error(String(res.status));
      const xml = await res.text();
      const items = xml.match(/<item[\s\S]*?<\/item>/g) ?? [];
      return items.slice(0, 15).map((it): NewsItem => {
        const title = clean(tag(it, "title"));
        const summary = clean(tag(it, "description")).slice(0, 220);
        const image = it.match(/<media:(?:content|thumbnail)[^>]*url="([^"]+)"/)?.[1] ?? it.match(/<enclosure[^>]*url="([^"]+)"/)?.[1] ?? tag(it, "description").match(/<img[^>]*src="([^"]+)"/)?.[1] ?? null;
        const text = `${title} ${summary}`;
        return { title, link: clean(tag(it, "link")), date: clean(tag(it, "pubDate")), summary, image: image?.startsWith("https://") ? image : null, source: f.source, coins: COINS.filter(([, r]) => r.test(text)).map(([c]) => c) };
      });
    }),
  );
  const sources: SourceStatus[] = results.map((r, i) => ({ source: FEEDS[i].source, ok: r.status === "fulfilled", count: r.status === "fulfilled" ? r.value.length : 0 }));
  const seen = new Set<string>();
  const items = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((n) => n.title && n.link && !seen.has(n.title.toLowerCase()) && seen.add(n.title.toLowerCase()))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 60);
  return { items, sources, fetchedAt: new Date().toISOString() };
});
