---
agent: codex
date: 2026-12-11
title: Busca BTC/ETH com mesmos limites e evidência prospectiva
status: partial
---
- Auditoria de 12h identificou vetos de swing, volume, regime e sinal; um erro de quote entre ~725 ciclos. Histórico não indica pausa generalizada do executor.
- Pilotos experimentais fixos passam a procurar BTC/ETH, escolher menor exposição entre sinais aprovados, manter uma posição por operador e todos os vetos. Modelos aprendidos permanecem BTC-only.
- Corrigidas razões obsoletas para retirados/posições abertas; diagnósticos renovados por ciclo. Sem reset de histórico, risco ou perdas.
- Pesquisa fixa fronteira prospectiva e aguarda velas 4h novas. Não contar relatório repetido como novo holdout. Nenhuma candidata reprovada promovida.
- Três testes de oportunidades e quatro Python passaram; core compilado. Evidências locais em work/reviews/no-entry-analysis-2026-12-11.json.
