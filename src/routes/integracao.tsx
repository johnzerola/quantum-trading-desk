import { createFileRoute } from "@tanstack/react-router";
import { API_URL, WS_URL } from "@/lib/backend";

export const Route = createFileRoute("/integracao")({
  head: () => ({
    meta: [
      { title: "Integração com backend — Trade Office" },
      { name: "description", content: "Como conectar seu backend de agentes, APIs gratuitas e MCPs ao Trade Office." },
      { property: "og:title", content: "Integração com backend — Trade Office" },
      { property: "og:description", content: "WebSocket de agentes, APIs grátis e MCPs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Integracao,
});

const APIS = [
  ["Binance Market Data", "Candles e WebSocket ao vivo, sem chave (já em uso)"],
  ["CoinGecko", "Preços, market cap, trending — plano grátis"],
  ["RSS CoinDesk / Cointelegraph / Decrypt", "Notícias do dia (já em uso)"],
  ["CryptoPanic", "Agregador de notícias com sentimento — conferir disponibilidade e limites do plano"],
  ["X API", "Não conectado. Exige acesso oficial e pode ter cobrança por uso; buscas externas disponíveis em Notícias."],
  ["Alternative.me Fear & Greed", "Índice de medo e ganância, sem chave"],
  ["DefiLlama", "TVL e dados DeFi, sem chave"],
];
const MCPS = [
  ["Firecrawl / Exa / Tavily MCP", "Busca e raspagem na web para o sub-agente Pesquisador"],
  ["CoinGecko MCP", "Dados de mercado direto para seus agentes"],
  ["Brave Search MCP", "Busca web com plano gratuito"],
];
const REPOS = ["Vibe-Trading", "FinceptTerminal", "TauricResearch/TradingAgents", "Self-improving AI trading machine"];

const SAMPLE = `{ "type": "agent_status", "agentId": "tech", "status": "analyzing", "task": "RSI 4h" }
{ "type": "event", "agentId": "ceo", "toAgentId": "web", "kind": "info", "message": "Pesquisar ETFs" }
{ "type": "operation", "operation": { "id": "op-1", "symbol": "BTCUSDT", "side": "LONG", "entry": 76000, "exit": 77000, "quantity": 0.05, "status": "closed", "agentId": "exec" } }
{ "type": "event", "agentId": "exec", "kind": "hit", "message": "TP atingido BTC +2.1%" }
{ "type": "agent_upsert", "agent": { "id": "macro", "name": "Macro", "role": "Juros e DXY", "emoji": "🌐", "status": "researching", "task": "FOMC" } }`;

function Integracao() {
  return (
    <main className="mx-auto max-w-4xl space-y-5 p-4 md:p-6">
      <header><h1 className="text-2xl font-bold tracking-tight md:text-3xl">Integração</h1><p className="mt-1 text-sm text-muted-foreground">Conecte seu sistema de agentes, APIs grátis e MCPs</p></header>
      <section className="panel space-y-3 p-5">
        <p className="panel-title">Conexão atual</p>
        <p className="flex justify-between gap-3 text-sm"><span className="text-muted-foreground">WebSocket</span><span className="truncate font-mono text-primary">{WS_URL ?? "não configurado (simulação)"}</span></p>
        <p className="flex justify-between gap-3 text-sm"><span className="text-muted-foreground">API REST</span><span className="truncate font-mono text-primary">{API_URL ?? "não configurado"}</span></p>
        <p className="text-sm text-muted-foreground">
          Defina <code className="text-primary">VITE_AGENTS_WS_URL</code> e <code className="text-primary">VITE_AGENTS_API_URL</code>. As entradas confirmadas são enviadas via <code>POST /orders</code>.
        </p>
        <pre className="overflow-x-auto rounded-xl bg-muted p-4 font-mono text-xs leading-relaxed">{SAMPLE}</pre>
        <p className="text-sm text-muted-foreground">Delegação: POST /tasks com fromAgentId, toAgentId e task. Mensagens e resultados reais vêm do seu sistema; sem conexão, a delegação é demonstrativa. Movimento de personagens é apenas visual.</p>
      </section>
      <List title="APIs gratuitas" items={APIS} />
      <List title="MCPs para pesquisa" items={MCPS} />
      <section className="panel p-5">
        <p className="panel-title mb-2">Inspirações</p>
        <p className="text-sm text-muted-foreground">{REPOS.join(" · ")} — layout tipo terminal, agentes com papéis (analista, risco, trader) e feedback de acertos para auto-melhoria.</p>
      </section>
    </main>
  );
}

function List({ title, items }: { title: string; items: string[][] }) {
  return (
    <section className="panel p-5">
      <p className="panel-title mb-3">{title}</p>
      <ul className="divide-y">
        {items.map(([n, d]) => (
          <li key={n} className="py-3 text-sm first:pt-0 last:pb-0"><p className="font-semibold">{n}</p><p className="mt-0.5 text-muted-foreground">{d}</p></li>
        ))}
      </ul>
    </section>
  );
}
