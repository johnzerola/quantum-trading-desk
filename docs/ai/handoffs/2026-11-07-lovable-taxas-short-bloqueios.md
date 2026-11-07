---
agent: lovable
date: 2026-11-07
title: Taxas e slippage configuráveis; SHORT e bloqueios testados
status: done
---
- `openPaper`/`closePaper`/`netPnlOf` em `src/lib/trading.ts`: preço com slippage, taxa por lado, resultado líquido (testes em `src/test/costs.test.ts`).
- Carteira: campos de taxa e slippage, colunas Bruto/Taxas/Líquido, preço de mercado vs preço executado.
- Saldo, placar e perda do dia usam o líquido; backtest usa os mesmos custos.
- Testado no navegador: SHORT aberto e fechado, bloqueio por perda diária e trava de emergência; nenhuma ordem real.
