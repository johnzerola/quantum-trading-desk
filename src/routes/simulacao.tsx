import { createFileRoute } from "@tanstack/react-router";
import { MonteCarloRunner } from "@/components/MonteCarloRunner";

export const Route = createFileRoute("/simulacao")({
  head: () => ({
    meta: [
      { title: "Monte Carlo antes da entrada — Trade Office" },
      { name: "description", content: "Simule milhares de caminhos de preço com volatilidade real antes de confirmar uma operação." },
      { property: "og:title", content: "Monte Carlo antes da entrada — Trade Office" },
      { property: "og:description", content: "Processamento de risco antes de cada trade." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <main className="p-4">
      <div className="mb-5 border-b pb-4"><h1 className="text-2xl font-semibold">Monte Carlo</h1><p className="mt-1 text-sm text-muted-foreground">5.000 cenários · volatilidade histórica · dados Binance</p></div>
      <MonteCarloRunner />
    </main>
  ),
});
