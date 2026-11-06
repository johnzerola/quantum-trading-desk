import { createServerFn } from "@tanstack/react-start";

export interface NewsItem { title: string; link: string; source: string; date: string }

const FEEDS = [
  { source: "CoinDesk", url: "https://www.coindesk.com/arc/outboundfeeds/rss/" },
  { source: "Cointelegraph", url: "https://cointelegraph.com/rss" },
  { source: "Decrypt", url: "https://decrypt.co/feed" },
];

const clean = (s: string) =>
  s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;|&#039;/g, "'").replace(/&quot;/g, '"').trim();

export const getCryptoNews = createServerFn({ method: "GET" }).handler(async () => {
  const results = await Promise.allSettled(
    FEEDS.map(async (f) => {
      const res = await fetch(f.url, { headers: { "User-Agent": "Mozilla/5.0 TradeOffice" } });
      const xml = await res.text();
      const items = xml.match(/<item[\s\S]*?<\/item>/g) ?? [];
      return items.slice(0, 15).map((it) => ({
        title: clean(it.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ""),
        link: clean(it.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? ""),
        date: clean(it.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? ""),
        source: f.source,
      }));
    }),
  );
  const all: NewsItem[] = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  return all
    .filter((n) => n.title)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 40);
});
