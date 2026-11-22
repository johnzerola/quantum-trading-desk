# Pares, horizontes e gráficos de posição (Lovable, 2026-11-22)
- `src/lib/pair-horizon.ts` (testado): fitStyle day/swing, monthlyBalances, monthlyRealized (ordens do runner), runHorizonGrid.
- `PairHorizonLab` em /comparacao: 6 táticas IA (BTC/ETH/BNB × day/swing) aplicadas a 6 agentes; simulação por horizonte em candles diários reais.
- `RunnerMonthly` em /banco: realizado mensal do runner via polling de 15 s.
- `OpenPositionCharts` no Banco: candles 1m + linhas entrada/stop/meta (marketForNetPct).
- Limite: estratégia não guarda par; operação ao vivo usa o ativo acompanhado.
