import { createFileRoute } from "@tanstack/react-router";
import { MonteCarloRunner } from "@/components/MonteCarloRunner";

export const Route = createFileRoute("/simulacao")({
  head: () => ({
    meta: [
      { title: "Monte Carlo antes da entrada — Trade Office" },
      { name: "description", content: "Simule milhares de caminhos de preço com volatilidade real antes de confirmar uma operação." },
      { property: "og:title", content: "Monte Carlo antes da entrada — Trade Office" },
      { property: "og:description", content: "Processamento de risco antes de cada trade." },
    ],
  }),
  component: () => (
    <main className="p-4">
      <MonteCarloRunner />
    </main>
  ),
});
