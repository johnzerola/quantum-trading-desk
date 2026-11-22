# Mapa do código (leia só a seção da sua tarefa)

## Telas (`src/routes/`)
- `index.tsx` Escritório 3D + eventos + resumo IA + controles virtuais por agente · `mercado.tsx` gráficos + análise IA sob demanda · `noticias.tsx` notícias/comunidade
- `simulacao.tsx` Monte Carlo + ordem simulada + backtest + laboratório de estratégias · `carteira.tsx` saldo virtual, placar, risco · `operacoes.tsx` histórico e simulação real de meses/anos por agente · `estrategias.tsx` editor manual, gerador IA e vínculos por agente · `comparacao.tsx` saldo e ganho relativo por agente/estratégia · `integracao.tsx` backend, APIs, handoffs

## Regras puras e testadas (`src/lib/`, testes em `src/test/`)
- `trading.ts` P&L, placar, `checkOrder` (risco obrigatório), conta simulada
- `backtest.ts` estratégias: médias, RSI, rompimento · `strategy-lab.ts` grade com treino/holdout · `analysis.ts` contexto RAG e schema de sinais
- `analysis.functions.ts` sinais via AI Gateway · `strategy-generation.functions.ts` estratégias completas via IA · `strategies.ts` regras compartilhadas · `historical-simulation.ts` meses/anos com Binance real · `strategy-comparison.ts` saldos isolados e ganho relativo por combinação · `sentiment.ts` sentimento de manchetes
- `autonomy.ts` decisões dos agentes · `office-state.ts` assentos/resumos · `performance.ts` qualidade gráfica
- `backoff.ts` limite de chamadas · `social-cache.ts` cache de fontes · `coins.ts` tags de moedas

## Dados ao vivo
- `live-prices.ts` um único WebSocket Binance (miniTicker) para fita de preços e carteira
- `market.ts` candles REST + stream do gráfico · `news.functions.ts` RSS (BR + global) · `social.functions.ts` Mastodon/Reddit
- `backend.ts` + `components/AgentsProvider.tsx` conexão com SEU backend (`VITE_AGENTS_WS_URL`, `VITE_AGENTS_API_URL`)

## Contrato do backend (WebSocket, uma mensagem JSON por linha)
`agent_status`, `agent_upsert`, `event`, `operation` — exemplos na página Integração. Ordens: `POST /orders`; tarefas: `POST /tasks`.

## Persistência
`persistence.ts` (localStorage hoje) → `docs/database-schema.sql` quando ativar banco. `hooks/use-strategies.ts` mantém biblioteca e vínculos versionados; aplicar não liga automação.

## Motor virtual 24 horas
- `runner/paper-server.ts` + `docker-compose.paper.yml`: Bun/Docker externo ao runtime web, somente virtual, com Binance, stops/metas/tempo e estado JSON em volume.
- `/banco` separa saldo local e servidor, sincroniza operações/estratégias/limites e controla `POST /paper/automation`.
- Ao ligar, o runner abre todos sem posição com preço real fresco e risco; não contém credenciais/rotas de corretora. O executor da aba continua sem retomar após reload.
