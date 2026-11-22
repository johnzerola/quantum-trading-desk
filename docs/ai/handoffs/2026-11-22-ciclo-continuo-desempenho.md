# Ciclo contínuo e tela Desempenho — 2026-11-22
- CONTINUOUS_REENTRY_MS = 60 s; análise do navegador a cada 15 s (ANALYZE_EVERY_MS) com 500 candles; ausência de sinal/histórico curto não para mais o agente (navegador e runner).
- `src/lib/agent-performance.ts` + `/desempenho`: acertos, perdas, taxa, realizado, ROI, posição aberta, contagem para reentrada e log de trocas de estratégia (localStorage `trade-office:evolution:v1`).
- Testes: `src/test/agent-performance.test.ts` (ROI, troca para a estratégia mais lucrativa após 5 ruins). 195 testes ok.
- Playwright: 7 entradas, 1 stop e 1 fechamento manual; ambos reentraram em ~60 s.
- Pendente: endereço real da VPS para VITE_AGENTS_API_URL.
