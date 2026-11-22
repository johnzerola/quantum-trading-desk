---
agent: lovable
date: 2026-11-22
title: Comparação de saldo e ganho por agente e estratégia
status: done
---
- Nova rota `/comparacao` com seleção de agentes e estratégias, uma carga de candles diários reais e saldos virtuais independentes.
- Ranking por ganho relativo ao saldo inicial, saldo final, resultado líquido, operações, entradas bloqueadas e maior queda.
- Gráfico SVG leve normalizado em 0% no início, com até oito linhas selecionáveis; sem biblioteca adicional.
- `strategy-comparison.ts` isola cada combinação e calcula `(saldo final / saldo inicial - 1) × 100`; testes dedicados cobrem lucro, perda, zero e independência.
- Nenhuma combinação escreve na Carteira, no placar ou no backend. Custos e risco são os mesmos da simulação histórica.
- Verificação: 167 testes em 22 arquivos; navegador criou uma estratégia RSI pela interface e comparou sete agentes × duas estratégias em três meses reais, totalizando 14 linhas e uma resposta Binance 200.
- Desktop e celular 390px sem overflow da página; gráfico e tabela com rolagem interna. Melhor ganho exibido −0,05%, saldo líder 9.995,00 USDT, preservando resultado negativo real.
- Zero erros de console/runtime e zero POST `/orders`; nenhum dado de teste entrou no feed ou na Carteira.
