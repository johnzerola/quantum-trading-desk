# Skill: adicionar estratégia de backtest
1. Em `src/lib/backtest.ts`, crie `backtestX(candles, ...)` usando `runSignals` (retorne "buy"/"sell"/null).
2. Registre em `STRATEGIES` e no seletor de `components/BacktestPanel.tsx`.
3. Teste em `src/test/strategies.test.ts` com candles sintéticos; rode `bunx vitest run`.
