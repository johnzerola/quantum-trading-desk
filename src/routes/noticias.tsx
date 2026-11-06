import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getCryptoNews } from "@/lib/news.functions";

const newsQuery = queryOptions({ queryKey: ["news"], queryFn: () => getCryptoNews(), staleTime: 120_000 });

export const Route = createFileRoute("/noticias")({
  head: () => ({
    meta: [
      { title: "Notícias cripto do dia — Trade Office" },
      { name: "description", content: "Manchetes cripto de CoinDesk, Cointelegraph e Decrypt que alimentam os agentes." },
      { property: "og:title", content: "Notícias cripto do dia — Trade Office" },
      { property: "og:description", content: "Feed de notícias cripto para seus agentes." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(newsQuery),
  component: Noticias,
});

function Noticias() {
  const { data } = useSuspenseQuery(newsQuery);
  return (
    <main className="mx-auto max-w-4xl space-y-2 p-4">
      <p className="panel-title mb-3">Feed de notícias · {data.length} manchetes</p>
      {data.length === 0 && <p className="text-muted-foreground">Nenhuma notícia disponível agora.</p>}
      {data.map((n) => (
        <a key={n.link} href={n.link} target="_blank" rel="noreferrer" className="panel block p-4 transition-colors hover:border-primary">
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
