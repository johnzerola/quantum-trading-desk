---
agent: codex
date: 2026-12-08
title: Evidência de estratégias e comparação de 50 projetos
status: partial
---
- 50 metadados/READMEs públicos consultados, commit e SHA256 em docs/PUBLIC-PROJECTS-50-2026-12-08.json. Comparação é documental, não auditoria integral ou ranking de retorno.
- CLI runner/strategy_evidence.py somente GET local: P&L líquido/fees/expectativa/bootstrap em blocos, reconciliação do ajuste agregado, cobertura dos diários e revisão de escalação após três perdas sem mutações. Até cinco agentes distintos, posições preservadas.
- Testes: 11 Python e três Bun passaram. Bundle local do runner compilou (128 módulos).
- Corrigido limite silencioso de 3MB dos diários no endpoint /runtime/coverage: até 32MB com skippedFiles explícito. healthy24hEvidence exige todas as amostras saudáveis; covers24hWindow apenas cobertura.
- Backup consistente SQLite e bundle anterior em G:/Quantum-Trading-Desk/backups/2026-12-08-coverage-fix. Reinício local controlado para aplicar monitoramento; não relaxar gates nem inventar operações.
- Investigação: preços/candles/sinais atualizados; entradas rejeitadas por sinal/volume/tendência ou stop QuantLab acima do teto. Ainda sem promessa de operações por hora; novos parâmetros precisam forward separado.
- Publicação isolada proposta em PR; outras mudanças locais anteriores, front/backends e dados não fazem parte desta publicação. Não afirmar sincronização integral de GitHub/local nem Docker operacional.
- Sem quântico instalado, sem treinamento de LLM, sem troca de estratégia operacional ou negociação real. Bootstrap diagnóstico não é Monte Carlo pré-ordem.
