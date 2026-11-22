import { createFileRoute, Link } from '@tanstack/react-router';
import { StrategyManager } from '@/components/StrategyManager';
import { StrategyMigrationPanel } from '@/components/StrategyMigrationPanel';
import { AgentPlaybooks } from '@/components/AgentPlaybooks';
import { AiStrategyGenerator } from '@/components/AiStrategyGenerator';
import { AiStrategyBatchGenerator } from '@/components/AiStrategyBatchGenerator';

export const Route = createFileRoute('/estrategias')({
  head: () => ({ meta: [
    { title: 'Estratégias dos agentes — Trade Office' },
    { name: 'description', content: 'Crie regras de entrada e saída sem IA ou gere parâmetros com IA para aplicar aos agentes em saldo virtual.' },
    { property: 'og:title', content: 'Estratégias dos agentes — Trade Office' },
    { property: 'og:description', content: 'Regras manuais e estratégias geradas com IA, sempre com risco e validação.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: StrategiesPage,
});

function StrategiesPage() {
  return <main className="mx-auto max-w-[1500px] space-y-6 p-4 pb-24 md:p-6">
    <header><h1 className="text-2xl font-bold tracking-tight md:text-3xl">Estratégias</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">Crie regras sem IA, gere uma proposta fundamentada ou aplique estratégias diferentes aos agentes. Toda execução é virtual e exige ação explícita.</p><Link to="/comparacao" className="mt-3 inline-flex text-sm font-medium text-primary underline underline-offset-4">Comparar saldo e ganho por agente →</Link></header>
    <AgentPlaybooks />
    <AiStrategyBatchGenerator />
    <AiStrategyGenerator />
    <StrategyManager />
    <StrategyMigrationPanel />
  </main>;
}
