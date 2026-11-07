import { createServerFn } from "@tanstack/react-start";

export interface NewsItem { lang: "pt" | "en"; category: Category; title: string; link: string; source: string; date: string; summary: string; image: string | null; coins: string[] }
export interface SourceStatus { lang: "pt" | "en"; category: Category; source: string; ok: boolean; count: number }

export type Category = "Cripto" | "Mercado" | "Análise";
const FEEDS: { source: string; url: string; lang: "pt" | "en"; category: Category }[] = [
  { source: "Livecoins", url: "https://livecoins.com.br/feed/", lang: "pt", category: "Cripto" },
  { source: "Portal do Bitcoin", url: "https://portaldobitcoin.uol.com.br/feed/", lang: "pt", category: "Cripto" },
  { source: "CriptoFácil", url: "https://criptofacil.com/feed/", lang: "pt", category: "Cripto" },
  { source: "InfoMoney", url: "https://www.infomoney.com.br/feed/", lang: "pt", category: "Mercado" },
  { source: "Money Times", url: "https://www.moneytimes.com.br/feed/", lang: "pt", category: "Mercado" },
  { source: "Exame", url: "https://exame.com/feed/", lang: "pt", category: "Mercado" },
  { source: "Valor Investe", url: "https://valorinveste.globo.com/rss/valorinveste", lang: "pt", category: "Mercado" },
  { source: "Investing.com BR", url: "https://br.investing.com/rss/news.rss", lang: "pt", category: "Mercado" },
  { source: "Brazil Journal", url: "https://braziljournal.com/feed/", lang: "pt", category: "Mercado" },
  { source: "Seu Dinheiro", url: "https://www.seudinheiro.com/feed/", lang: "pt", category: "Análise" },
  { source: "Suno", url: "https://www.suno.com.br/noticias/feed/", lang: "pt", category: "Análise" },
  { source: "CoinDesk", url: "https://www.coindesk.com/arc/outboundfeeds/rss/", lang: "en", category: "Cripto" },
  { source: "Cointelegraph", url: "https://cointelegraph.com/rss", lang: "en", category: "Cripto" },
  { source: "Decrypt", url: "https://decrypt.co/feed", lang: "en", category: "Cripto" },
  { source: "Bitcoin Magazine", url: "https://bitcoinmagazine.com/feed", lang: "en", category: "Cripto" },
];

const COINS: [string, RegExp][] = [
  ["BTC", /\b(bitcoin|btc)\b/i], ["ETH", /\b(ethereum|ether|eth)\b/i], ["SOL", /\b(solana|sol)\b/i],
  ["XRP", /\b(xrp|ripple)\b/i], ["BNB", /\b(bnb|binance coin)\b/i], ["DOGE", /\b(dogecoin|doge)\b/i], ["IBOV", /\b(ibovespa|ibov|b3)\b/i], ["USD", /\b(dólar|dolar|dollar)\b/i],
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
      const buf = await res.arrayBuffer();
      const head = new TextDecoder("latin1").decode(buf.slice(0, 200));
      const charset = /encoding="(iso-8859-1|windows-1252)"/i.test(head) || /iso-8859-1/i.test(res.headers.get("content-type") ?? "") ? "latin1" : "utf-8";
      const xml = new TextDecoder(charset).decode(buf);
      const items = xml.match(/<item[\s\S]*?<\/item>/g) ?? [];
      return items.slice(0, 12).map((it): NewsItem => {
        const title = clean(tag(it, "title"));
        const summary = clean(tag(it, "description")).replace(/The post .* appeared first on .*$/, "").trim().slice(0, 220);
        const image = it.match(/<media:(?:content|thumbnail)[^>]*url="([^"]+)"/)?.[1] ?? it.match(/<enclosure[^>]*url="([^"]+)"/)?.[1] ?? tag(it, "description").match(/<img[^>]*src="([^"]+)"/)?.[1] ?? null;
        const text = `${title} ${summary}`;
        return { title, link: clean(tag(it, "link")), date: clean(tag(it, "pubDate")), summary, image: image?.startsWith("https://") ? image : null, source: f.source, lang: f.lang, category: f.category, coins: COINS.filter(([, r]) => r.test(text)).map(([c]) => c) };
      });
    }),
  );
  const sources: SourceStatus[] = results.map((r, i) => ({ source: FEEDS[i].source, lang: FEEDS[i].lang, category: FEEDS[i].category, ok: r.status === "fulfilled", count: r.status === "fulfilled" ? r.value.length : 0 }));
  const seen = new Set<string>();
  const items = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((n) => n.title && n.link && !seen.has(n.title.toLowerCase()) && seen.add(n.title.toLowerCase()))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 120);
  return { items, sources, fetchedAt: new Date().toISOString() };
});
