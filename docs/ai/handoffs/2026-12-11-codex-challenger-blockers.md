---
agent: codex
date: 2026-12-11
title: Corrigir diagnóstico de rejeição e estresse de candidatas
status: done
---
- Doze candidatas REJECTED_DEVELOPMENT, não apenas esperando: todas com <30 trades; 11 não positivas. Waiting sozinho não repara validação congelada.
- Blockers explícitos e earliest31BarsCloseAt; período final sem trades não rotulado como perda observada.
- Estresse conserva notional base; custos maiores não encolhem posição para esconder perda.
- Arquivo imutável de candles 15m/4h no banco de pesquisa; incluído em backup diário. Sem reescrever frozen/observations anteriores.
- Core e execução não alterados; risco preservado. Jobs habilitados/resultados zero; nenhuma promoção.
- Oito testes Python passaram. Pesquisa real atualizada e relatório exposto sem reiniciar executor.
