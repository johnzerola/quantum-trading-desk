---
agent: codex
date: 2026-12-11
title: Oito engines e funções de avaliação incorporadas
status: done
---
- Metadados/árvores/licenças e 16 arquivos de código primário consultados e fixados por commit/hash, docs/EIGHT-ENGINE-SOURCES.json.
- Função MIT read_frozen_input do Vibe Trading extraída integralmente com LICENSE/NOTICE, sem imports transitivos do framework.
- Métricas próprias de trades, drawdown marcado e split com embargo; research_pack usa arquivo de auditoria real e snapshots públicos frescos. Cinco testes.
- Integrado no job de aprendizado; execução real somente leitura concluiu. Nenhuma promoção, ordem ou risco alterados.
- vectorbt Commons Clause; Backtrader GPL e Fincept AGPL não transplantados. Detalhes e funções concretas em docs/EIGHT-ENGINES-IMPLEMENTATION-REVIEW.md.
- TradingAgents HEAD atual é TypeScript; não alegar conexão com API Python anterior. RL/LLM/correlação ficam propostas, não integradas por cadastro.
