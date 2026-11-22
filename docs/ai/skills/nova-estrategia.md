# Skill: adicionar e validar estratégia
1. Em `src/lib/backtest.ts`, crie `backtestX(candles, ...)` usando candles fechados e custos por lado.
2. Registre em `STRATEGIES` e no seletor de `components/BacktestPanel.tsx`.
3. Se for candidata da pesquisa, inclua um pequeno conjunto de parâmetros em `strategy-lab.ts`; não otimize no bloco de validação.
4. Treino = primeiros 70%; holdout = últimos 30%, avaliado uma única vez. Menos de 3 saídas = amostra insuficiente.
5. “Candidata ao saldo virtual” não significa estratégia lucrativa nem autoriza dinheiro real. Não a adote automaticamente.
6. Teste regras em `src/test/strategies.test.ts` e isolamento temporal em `src/test/strategy-lab.test.ts`; rode `bunx vitest run`.
7. Confira viés de futuro e indicadores recursivos conforme as referências oficiais:
   - https://www.freqtrade.io/en/stable/lookahead-analysis/
   - https://www.freqtrade.io/en/stable/recursive-analysis/
   - https://qlib.readthedocs.io/en/stable/
   - https://vectorbt.dev/
