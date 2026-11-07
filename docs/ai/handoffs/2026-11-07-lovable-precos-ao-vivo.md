---
agent: lovable
date: 2026-11-07
title: Fita de preços ao vivo, manchetes, linhas de entrada/saída e novas estratégias
status: done
---
- Um único WebSocket Binance (`src/lib/live-prices.ts`) alimenta a fita com 16 criptos e a Carteira (sem travadas de 10s).
- Faixa de manchetes BR + globais no topo (`components/Tapes.tsx`).
- Gráfico mostra linha de entrada e marcas de compra/saída das suas operações.
- Backtest ganhou RSI e Rompimento (`src/lib/backtest.ts`, testes em `src/test/strategies.test.ts`).
- Criado banco de contexto/design para IAs (`docs/ai/`, `docs/DESIGN-SYSTEM.md`, `docs/INTEGRACOES.md`).
- Pendente: ordens reais exigem seu backend (`POST /orders`); aqui continuam simuladas a preço real.
