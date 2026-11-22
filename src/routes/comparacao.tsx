import { createFileRoute } from '@tanstack/react-router';
import { StrategyComparison } from '@/components/StrategyComparison';
import { PairHorizonLab } from '@/components/PairHorizonLab';

export const Route = createFileRoute('/comparacao')({
  head: () => ({
    meta: [
      { title: 'Comparação de agentes e estratégias — Trade Office' },
      { name: 'description', content: 'Compare saldo virtual, ganho sobre o saldo inicial e curvas históricas de cada agente por estratégia.' },
      { property: 'og:title', content: 'Comparação de agentes e estratégias — Trade Office' },
      { property: 'og:description', content: 'Ranking e gráfico de desempenho histórico com preços reais e saldo virtual isolado.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  }),
  component: ComparisonPage,
});

function ComparisonPage() {
  return (
    <main className="mx-auto max-w-[1600px] space-y-6 p-4 pb-24 md:p-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Comparação de desempenho</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Coloque agentes e estratégias no mesmo período, com o mesmo saldo inicial e os mesmos custos.
        </p>
      </header>
      <PairHorizonLab />
      <StrategyComparison />
    </main>
  );
}
