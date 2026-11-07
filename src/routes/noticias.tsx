import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getCryptoNews } from "@/lib/news.functions";
import { Button } from "@/components/ui/button";
import { RefreshCw, ArrowUpRight } from "lucide-react";
import { useState } from "react";

const newsQuery = queryOptions({ queryKey: ["news"], queryFn: () => getCryptoNews(), staleTime: 120_000, refetchInterval: 120_000 });

export const Route = createFileRoute("/noticias")({
  head: () => ({
    meta: [
      { title: "Notícias cripto do dia — Trade Office" },
      { name: "description", content: "Manchetes cripto de CoinDesk, Cointelegraph e Decrypt que alimentam os agentes." },
      { property: "og:title", content: "Notícias cripto do dia — Trade Office" },
      { property: "og:description", content: "Feed de notícias cripto para seus agentes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(newsQuery),
  component: Noticias,
});

function Noticias() {
  const { data, refetch, isFetching, dataUpdatedAt } = useSuspenseQuery(newsQuery);
  const [source, setSource] = useState("Todas");
  const hydrated = useHydrated();
  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
      <div className="flex items-center justify-between"><div><h1 className="text-2xl font-bold tracking-tight md:text-3xl">Notícias</h1><p className="mt-1 text-sm text-muted-foreground tabular">RSS · {data.length} manchetes · {hydrated ? new Date(dataUpdatedAt).toLocaleTimeString('pt-BR') : '—'}</p></div><Button variant="outline" size="icon" onClick={()=>refetch()} disabled={isFetching} aria-label="Atualizar notícias" title="Atualizar notícias"><RefreshCw className={isFetching?'animate-spin':''}/></Button></div>
      <section className="panel space-y-3 p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 font-semibold">Mercados no X <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">Não conectado</span></h2><p role="status" className="text-xs text-muted-foreground">Não conectado · nenhuma publicação recebida</p></div><div className="flex flex-wrap gap-2">{['Bitcoin','Ethereum','Solana'].map(term=><Button asChild key={term} variant="outline" size="sm"><a href={`https://x.com/search?q=${encodeURIComponent(term+' crypto')}&f=live`} target="_blank" rel="noreferrer">{term}<ArrowUpRight/></a></Button>)}</div></div><p className="text-sm text-muted-foreground">Requer conta de desenvolvedor X, Bearer Token oficial e acesso à busca de publicações recentes. Disponibilidade, limites e cobrança dependem do seu plano no X. A conexão foi cancelada; as buscas acima abrem o X e não alimentam este feed.</p><p className="text-xs text-muted-foreground">Fonte: X · horário da publicação: indisponível enquanto desconectado</p><Button asChild variant="link" size="sm"><a href="https://docs.x.com/x-api/introduction" target="_blank" rel="noreferrer">Requisitos da API X<ArrowUpRight/></a></Button></section>
      <div className="segmented" role="radiogroup" aria-label="Fonte">{['Todas','CoinDesk','Cointelegraph','Decrypt'].map(s=><button key={s} role="radio" aria-checked={source===s} data-active={source===s} onClick={()=>setSource(s)}>{s}</button>)}</div>
      {data.length === 0 && <p className="text-muted-foreground">Nenhuma notícia disponível agora.</p>}
      {data.filter(n=>source==='Todas'||n.source===source).map((n) => (
        <a key={n.link} href={n.link} target="_blank" rel="noreferrer" className="panel block p-4 transition-transform hover:-translate-y-0.5 hover:text-primary">
          <div className="mb-1.5 flex gap-3 text-xs font-semibold">
            <span className="text-primary">{n.source}</span>
            <span className="text-muted-foreground">{n.date && hydrated ? new Date(n.date).toLocaleString("pt-BR") : ""}</span>
          </div>
          <p className="font-medium">{n.title}</p>
        </a>
      ))}
    </main>
  );
}
