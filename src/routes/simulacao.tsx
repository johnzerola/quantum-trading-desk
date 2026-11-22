import { createFileRoute, Link } from "@tanstack/react-router";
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
    <main className="mx-auto max-w-[1600px] p-4 md:p-6">
      <div className="mb-6"><h1 className="text-2xl font-bold tracking-tight md:text-3xl">Monte Carlo</h1><p className="mt-1 text-sm text-muted-foreground">10.000 cenários · GBM ou bootstrap · dados Binance</p><Link to="/operacoes" className="mt-3 inline-flex text-sm font-medium text-primary underline underline-offset-4">Operações e simulação de meses e anos →</Link></div>
      <MonteCarloRunner />
    </main>
  ),
});
