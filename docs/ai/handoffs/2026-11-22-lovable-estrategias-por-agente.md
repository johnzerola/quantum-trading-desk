---
agent: lovable
date: 2026-11-22
title: Estratégias manuais e IA com simulação individual por agente
status: done
---
- Nova rota `/estrategias`: editor sem IA para médias, RSI e rompimento, LONG/SHORT, valor virtual, stop, meta e tempo; salvar, editar, duplicar, excluir e vincular a cada agente.
- `strategies.ts` concentra schema e avaliador compartilhado; `use-strategies.ts` persiste biblioteca/vínculos localmente sem ligar automação.
- `strategy-generation.functions.ts` gera configuração completa com AI Gateway usando candles reais, Monte Carlo, holdout e notícias; salvar/aplicar exige clique e não abre ordens.
- Executor virtual usa a estratégia do agente para entrada e saída técnica; stops/metas/tempo continuam ativos com app aberto e automação não retoma após reload.
- `HistoricalSimulation` carrega uma vez os candles diários Binance e calcula saldos isolados para todos os agentes ou um selecionado, com curva, retorno, drawdown e ledger.
- Verificação: 164 testes em 21 arquivos; criação manual e reload, geração/aplicação IA real, três meses reais com sete agentes e comparação divergente no Gestor de Risco; celular 390px sem overflow; zero erros e zero POST `/orders`.
- Limites: candles diários não revelam a sequência intraday, então stop tem prioridade conservadora; resultados históricos e parâmetros da IA não garantem lucro nem autorizam dinheiro real.
