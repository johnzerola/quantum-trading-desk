import { createFileRoute } from "@tanstack/react-router";
import { API_URL, WS_URL } from "@/lib/backend";

export const Route = createFileRoute("/integracao")({
  head: () => ({
    meta: [
      { title: "Integração com backend — Trade Office" },
      { name: "description", content: "Como conectar seu backend de agentes, APIs gratuitas e MCPs ao Trade Office." },
      { property: "og:title", content: "Integração com backend — Trade Office" },
      { property: "og:description", content: "WebSocket de agentes, APIs grátis e MCPs." },
    ],
  }),
  component: Integracao,
});

const APIS = [
  ["Binance Market Data", "Candles e WebSocket ao vivo, sem chave (já em uso)"],
  ["CoinGecko", "Preços, market cap, trending — plano grátis"],
  ["RSS CoinDesk / Cointelegraph / Decrypt", "Notícias do dia (já em uso)"],
  ["CryptoPanic", "Agregador de notícias com sentimento — chave grátis"],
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
{ "type": "event", "agentId": "exec", "kind": "hit", "message": "TP atingido BTC +2.1%" }
{ "type": "agent_upsert", "agent": { "id": "macro", "name": "Macro", "role": "Juros e DXY", "emoji": "🌐", "status": "researching", "task": "FOMC" } }`;

function Integracao() {
  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4">
      <section className="panel space-y-3 p-5">
        <p className="panel-title">Conexão atual</p>
        <p className="font-mono text-sm">WebSocket: <span className="text-primary">{WS_URL ?? "não configurado (simulação)"}</span></p>
        <p className="font-mono text-sm">API REST: <span className="text-primary">{API_URL ?? "não configurado"}</span></p>
        <p className="text-sm text-muted-foreground">
          Defina <code className="text-primary">VITE_AGENTS_WS_URL</code> e <code className="text-primary">VITE_AGENTS_API_URL</code>. As entradas confirmadas são enviadas via <code>POST /orders</code>.
        </p>
        <pre className="overflow-x-auto rounded bg-muted p-3 font-mono text-xs">{SAMPLE}</pre>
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
      <ul className="space-y-2">
        {items.map(([n, d]) => (
          <li key={n} className="text-sm"><span className="font-mono text-primary">{n}</span> — <span className="text-muted-foreground">{d}</span></li>
        ))}
      </ul>
    </section>
  );
}
