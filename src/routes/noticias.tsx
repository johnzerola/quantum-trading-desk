import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { getCryptoNews, type NewsItem } from "@/lib/news.functions";
import { getSocialPosts } from "@/lib/social.functions";
import { Button } from "@/components/ui/button";
import { RefreshCw, ArrowUpRight, Search, Newspaper } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const newsQuery = queryOptions({ queryKey: ["news"], queryFn: () => getCryptoNews(), staleTime: 60_000, refetchInterval: 90_000 });
const socialQuery = queryOptions({ queryKey: ["social"], queryFn: () => getSocialPosts(), staleTime: 45_000, refetchInterval: 60_000 });
const COINS = ["Todas", "BTC", "ETH", "SOL", "XRP", "IBOV", "USD"];
const CATS = ["Todas", "Cripto", "Mercado", "Análise"];

export const Route = createFileRoute("/noticias")({
  head: () => ({
    meta: [
      { title: "Notícias cripto do dia — Trade Office" },
      { name: "description", content: "Manchetes cripto ao vivo de CoinDesk, Cointelegraph, Decrypt, Bitcoin Magazine e CryptoSlate, filtradas por moeda." },
      { property: "og:title", content: "Notícias cripto do dia — Trade Office" },
      { property: "og:description", content: "Feed de notícias cripto filtrado por moeda para seus agentes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(newsQuery),
  component: Noticias,
});

function ago(date: string, now: number) {
  const t = new Date(date).getTime();
  if (!t) return "";
  const m = Math.max(0, Math.round((now - t) / 60000));
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `há ${h} h` : new Date(t).toLocaleDateString("pt-BR");
}

function Meta({ n, now, hydrated }: { n: NewsItem; now: number; hydrated: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="font-semibold text-primary">{n.source}</span>
      {hydrated && n.date && <time dateTime={n.date} title={new Date(n.date).toLocaleString("pt-BR")} className="text-muted-foreground tabular">{ago(n.date, now)}</time>}
      {n.coins.map((c) => <span key={c} className="rounded-full bg-accent px-2 py-0.5 font-semibold text-accent-foreground">{c}</span>)}
    </div>
  );
}

function Noticias() {
  const { data, refetch, isFetching } = useSuspenseQuery(newsQuery);
  const [source, setSource] = useState("Todas");
  const [coin, setCoin] = useState("Todas");
  const [q, setQ] = useState("");
  const [lang, setLang] = useState<"pt" | "en" | "all">("pt");
  const [cat, setCat] = useState("Todas");
  const hydrated = useHydrated();
  const [now, setNow] = useState(0);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, [data]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.items.filter((n) => (lang === "all" || n.lang === lang) && (cat === "Todas" || n.category === cat) && (source === "Todas" || n.source === source) && (coin === "Todas" || n.coins.includes(coin)) && (!term || `${n.title} ${n.summary}`.toLowerCase().includes(term)));
  }, [data, source, coin, q, lang, cat]);
  const [top, ...rest] = list;
  const lastHour = hydrated ? data.items.filter((n) => now - new Date(n.date).getTime() < 3_600_000).length : 0;

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Notícias</h1>
          <p className="mt-1 text-sm text-muted-foreground tabular">
            {data.items.length} manchetes · {hydrated ? `${lastHour} na última hora · atualizado ${new Date(data.fetchedAt).toLocaleTimeString("pt-BR")}` : "—"}
          </p>
        </div>
        <Button variant="outline" size="icon" onClick={() => refetch()} disabled={isFetching} aria-label="Atualizar notícias" title="Atualizar notícias"><RefreshCw className={isFetching ? "animate-spin" : ""} /></Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="segmented" role="radiogroup" aria-label="Idioma">
          {([["pt", "Português (BR)"], ["en", "Inglês"], ["all", "Todos"]] as const).map(([v, l]) => <button key={v} role="radio" aria-checked={lang === v} data-active={lang === v} onClick={() => { setLang(v); setSource("Todas"); }}>{l}</button>)}
        </div>
        <div className="segmented" role="radiogroup" aria-label="Categoria">
          {CATS.map((c) => <button key={c} role="radio" aria-checked={cat === c} data-active={cat === c} onClick={() => { setCat(c); setSource("Todas"); }}>{c === "Análise" ? "Análise & research" : c}</button>)}
        </div>
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Status das fontes">
        {data.sources.filter((s) => (lang === "all" || s.lang === lang) && (cat === "Todas" || s.category === cat)).map((s) => (
          <button key={s.source} onClick={() => setSource(source === s.source ? "Todas" : s.source)} data-active={source === s.source}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors data-[active=true]:border-primary data-[active=true]:text-primary ${s.ok ? "text-foreground" : "text-muted-foreground"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${s.ok ? "bg-bull" : "bg-destructive"}`} />{s.source}<span className="text-muted-foreground tabular">{s.ok ? s.count : "falhou"}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar manchetes (ex.: ETF, Fed, hack)" aria-label="Buscar notícias" className="h-10 w-full rounded-full border bg-card pl-9 pr-4 text-sm outline-none focus:ring-2 focus:ring-ring" />
        </label>
        <div className="segmented overflow-x-auto" role="radiogroup" aria-label="Ativo">
          {COINS.map((c) => <button key={c} role="radio" aria-checked={coin === c} data-active={coin === c} onClick={() => setCoin(c)}>{c}</button>)}
        </div>
      </div>

      {!top && <p className="panel p-6 text-center text-muted-foreground">Nenhuma notícia para esses filtros.</p>}

      {top && (
        <a href={top.link} target="_blank" rel="noreferrer" className="panel group grid overflow-hidden md:grid-cols-[1.2fr_1fr]">
          {top.image ? <img src={top.image} alt="" loading="lazy" className="h-48 w-full object-cover md:h-full" /> : <div className="flex h-32 items-center justify-center bg-accent md:h-full"><Newspaper className="size-10 text-muted-foreground" /></div>}
          <div className="space-y-2 p-5">
            <Meta n={top} now={now} hydrated={hydrated} />
            <h2 className="text-lg font-semibold leading-snug group-hover:text-primary">{top.title}</h2>
            {top.summary && <p className="line-clamp-3 text-sm text-muted-foreground">{top.summary}</p>}
          </div>
        </a>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {rest.map((n) => (
          <a key={n.link} href={n.link} target="_blank" rel="noreferrer" className="panel group flex gap-3 p-4 transition-transform hover:-translate-y-0.5">
            {n.image && <img src={n.image} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0 space-y-1">
              <Meta n={n} now={now} hydrated={hydrated} />
              <p className="line-clamp-2 font-medium leading-snug group-hover:text-primary">{n.title}</p>
              {n.summary && <p className="line-clamp-1 text-xs text-muted-foreground">{n.summary}</p>}
            </div>
          </a>
        ))}
      </div>

      <SocialFeed now={now} hydrated={hydrated} />
    </main>
  );
}

function SocialFeed({ now, hydrated }: { now: number; hydrated: boolean }) {
  const { data, isLoading, isError, refetch, isFetching } = useQuery(socialQuery);
  return (
    <section className="panel space-y-3 p-5" aria-label="Redes sociais">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Comunidade ao vivo</h2>
          <p className="text-xs text-muted-foreground">Mastodon e Reddit públicos, grátis e sem chave · alternativa ao X pago</p>
        </div>
        <div className="flex items-center gap-2">
          {data?.sources.map((s) => <span key={s.source} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"><span className={`h-1.5 w-1.5 rounded-full ${s.ok ? "bg-bull" : "bg-destructive"}`} />{s.source}</span>)}
          <Button variant="ghost" size="icon" onClick={() => refetch()} disabled={isFetching} aria-label="Atualizar comunidade"><RefreshCw className={isFetching ? "animate-spin" : ""} /></Button>
        </div>
      </div>
      {isLoading && <p className="text-sm text-muted-foreground">Carregando publicações…</p>}
      {isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar as redes agora.</p>}
      <ul className="divide-y">
        {data?.posts.map((p) => (
          <li key={p.id}>
            <a href={p.link} target="_blank" rel="noreferrer" className="block py-3 hover:text-primary">
              <div className="mb-1 flex flex-wrap gap-2 text-xs">
                <span className={`rounded-full px-2 py-0.5 font-semibold ${p.network === "Reddit" ? "bg-accent text-accent-foreground" : "bg-primary/15 text-primary"}`}>{p.network}</span>
                <span className="text-muted-foreground">{p.author}</span>
                {hydrated && <time dateTime={p.date} title={new Date(p.date).toLocaleString("pt-BR")} className="text-muted-foreground tabular">{ago(p.date, now)}</time>}
              </div>
              <p className="line-clamp-3 text-sm">{p.text}</p>
            </a>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">X não conectado: sem créditos, nenhuma publicação do X é exibida. <a className="underline" href="https://x.com/search?q=bitcoin&f=live" target="_blank" rel="noreferrer">Abrir busca no X</a></p>
    </section>
  );
}
