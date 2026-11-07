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
const REPOS = [
  ["freqtrade/freqtrade", "Bot cripto com backtest e otimização (56k ⭐)"],
  ["HKUDS/Vibe-Trading", "Agente pessoal de trade (38k ⭐)"],
  ["Fincept-Corporation/FinceptTerminal", "Terminal de análise de mercado (34k ⭐)"],
  ["OpenByteInc/QuantDinger", "Sistema de trade com agentes, MCP, paper/live e risco (14k ⭐)"],
  ["polakowo/vectorbt", "Milhares de backtests rápidos — ótimo par para Monte Carlo (10k ⭐)"],
  ["atilaahmettaner/tradingview-mcp", "MCP de análise técnica e screeners (5k ⭐)"],
  ["paperswithbacktest/awesome-systematic-trading", "Lista curada de estratégias e bibliotecas (15k ⭐)"],
];
const CLIS = [
  ["Codex CLI / Claude Code / Hermes", "Leem AGENTS.md e docs/ai/ (banco de contexto). Ao terminar, gravam um handoff que aparece abaixo."],
  ["Economia de tokens", "Contexto curto em docs/ai/CONTEXT.md, regras em funções testadas e handoffs de 5 linhas em vez de reler o chat."],
  ["MCPs sugeridos", "GitHub MCP, Context7 (docs), tradingview-mcp, Brave/Exa (pesquisa), CoinGecko."],
];

interface Handoff { agent: string; date: string; title: string; status: string; body: string }
const HANDOFFS: Handoff[] = Object.entries(import.meta.glob("/docs/ai/handoffs/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>)
  .map(([, raw]) => {
    const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    const meta = Object.fromEntries((m?.[1] ?? "").split("\n").map((l) => { const [k, ...v] = l.split(":"); return [k!.trim(), v.join(":").replace(/#.*$/, "").trim()]; }));
    return { agent: meta["agent"] ?? "?", date: meta["date"] ?? "", title: meta["title"] ?? "Sem título", status: meta["status"] ?? "done", body: (m?.[2] ?? raw).trim() };
  })
  .sort((a, b) => b.date.localeCompare(a.date));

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
      <List title="Codex, Claude Code, CLIs e MCPs" items={CLIS} />
      <section className="panel space-y-3 p-5" aria-label="Diário das IAs">
        <p className="panel-title">Diário das IAs (handoffs)</p>
        <p className="text-xs text-muted-foreground">Cada IA que termina uma tarefa grava um resumo em docs/ai/handoffs/. Lido do repositório — não é inventado.</p>
        <ol className="space-y-3">
          {HANDOFFS.map((h) => (
            <li key={h.date + h.title} className="rounded-2xl bg-muted p-4">
              <p className="flex flex-wrap items-center gap-2 text-xs"><span className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-primary">{h.agent}</span><span className="text-muted-foreground tabular">{h.date}</span><span className={h.status === "done" ? "text-bull" : h.status === "blocked" ? "text-bear" : "text-muted-foreground"}>{h.status === "done" ? "concluído" : h.status === "blocked" ? "bloqueado" : "parcial"}</span></p>
              <p className="mt-1 font-semibold">{h.title}</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">{h.body.split("\n").filter((l) => l.startsWith("- ")).map((l) => <li key={l}>{l.slice(2)}</li>)}</ul>
            </li>
          ))}
        </ol>
      </section>
      <List title="Repositórios úteis (consultados no GitHub)" items={REPOS} />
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
