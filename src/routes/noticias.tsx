import { createFileRoute } from "@tanstack/react-router";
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
  return (
    <main className="mx-auto max-w-5xl space-y-4 p-4">
      <div className="flex items-center justify-between"><div><h1 className="text-2xl font-semibold">Notícias & pulso do mercado</h1><p className="mt-1 text-xs text-muted-foreground">RSS · {data.length} manchetes · {new Date(dataUpdatedAt).toLocaleTimeString('pt-BR')}</p></div><Button variant="outline" size="icon" onClick={()=>refetch()} disabled={isFetching} aria-label="Atualizar notícias" title="Atualizar notícias"><RefreshCw className={isFetching?'animate-spin':''}/></Button></div>
      <section className="space-y-3 border-y py-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Mercados no X</h2><p role="status" className="text-xs text-muted-foreground">Não conectado · nenhuma publicação recebida</p></div><div className="flex flex-wrap gap-2">{['Bitcoin','Ethereum','Solana'].map(term=><Button asChild key={term} variant="outline" size="sm"><a href={`https://x.com/search?q=${encodeURIComponent(term+' crypto')}&f=live`} target="_blank" rel="noreferrer">{term}<ArrowUpRight/></a></Button>)}</div></div><p className="text-sm text-muted-foreground">Requer conta de desenvolvedor X, Bearer Token oficial e acesso à busca de publicações recentes. Disponibilidade, limites e cobrança dependem do seu plano no X. A conexão foi cancelada; as buscas acima abrem o X e não alimentam este feed.</p><p className="font-mono text-xs text-muted-foreground">Fonte: X · horário da publicação: indisponível enquanto desconectado</p><Button asChild variant="link" size="sm"><a href="https://docs.x.com/x-api/introduction" target="_blank" rel="noreferrer">Requisitos da API X<ArrowUpRight/></a></Button></section>
      <div className="flex flex-wrap gap-1">{['Todas','CoinDesk','Cointelegraph','Decrypt'].map(s=><Button key={s} size="sm" variant={source===s?'secondary':'ghost'} onClick={()=>setSource(s)}>{s}</Button>)}</div>
      {data.length === 0 && <p className="text-muted-foreground">Nenhuma notícia disponível agora.</p>}
      {data.filter(n=>source==='Todas'||n.source===source).map((n) => (
        <a key={n.link} href={n.link} target="_blank" rel="noreferrer" className="block border-b py-4 transition-colors hover:text-primary">
          <div className="mb-1 flex gap-3 font-mono text-[10px] uppercase">
            <span className="text-primary">{n.source}</span>
            <span className="text-muted-foreground">{n.date ? new Date(n.date).toLocaleString("pt-BR") : ""}</span>
          </div>
          <p className="font-medium">{n.title}</p>
        </a>
      ))}
    </main>
  );
}
