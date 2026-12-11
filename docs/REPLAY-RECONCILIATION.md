# Replay independente e controles de pesquisa

Comparação executada em 11/12/2026: 18 casos, BTC/ETH 4h, Donchian/EMA pullback/Bollinger, custos 1x/2x/3x. São 273 avaliações de trades, não 273 novas ordens no demo. Todos coincidiram; maior diferença líquida absoluta 5.86e-15 USD, tolerância 1e-8 USD. Resultado público em REPLAY-RECONCILIATION-2026-12-11.json.

## Contrato e correções

- Sinais da vela fechada anterior, entrada na abertura seguinte. ATR Wilder causal. Dados e sinais arquivados com SHA256.
- Saída conhecida por sinal/tempo executa na abertura antes de usar extremos posteriores da vela. Stops com gap executam na abertura pior; alvo no preço limitado; stop primeiro em vela ambígua. Sem reentrada após saída naquela vela.
- Stops/alvos invertidos a partir do P&L líquido, incluindo ambas comissões e slippage de saída, para concordar com trading.ts/netPnlOf. Mesma correção no replayPilot de aprendizado; nada é reescrito no histórico financeiro.
- Comissão 0.1% e slippage 0.05% por lado, multiplicados no stress. Tamanho base congelado no stress: min(20 USD, 0.20 USD / ((stopPct+0.3)/100)). Caixa inicial 10000 USD. Pesquisa isolada por estratégia, não simulação simultânea da carteira.
- Planner OHLC independente implementa as regras novamente; vectorbt 1.2.1 recebe seus eventos e calcula fills/comissões/P&L. Não recebe eventos do replay principal. Os sinais são compartilhados e congelados: independência de contabilidade e planejamento, não de previsão ou seleção de estratégia.
- Contrato paper-replay-net-v2. Modelos legados recusados. Experimentos QuantLab ganham novo identificador de coorte, preservando registros anteriores e exigindo dados posteriores à nova fronteira. Os 12 challengers atuais reprovaram desenvolvimento; zero promovidos.

## Adaptações dos oito projetos

| Referência | Implementado e escopo |
| --- | --- |
| LEAN | Drawdown sobre equity marcada com detecção de lacunas; limites existentes de carteira preservados. Replay independente usa vectorbt, não LEAN. |
| vectorbt | 18 comparações independentes, custos/slippage e testes long/short/gaps. Dependência pesquisa, sem copiar/distribuir seu código. |
| Backtrader | Métricas próprias: bruto/líquido/taxas, streaks, duração e direção. Nenhum código GPL transplantado. |
| FinRL | Partições cronológicas com embargo; custos normais/estressados antes de promoção. Não há treinamento RL instalado por esta alteração. |
| Qlib | Contexto de retornos ajustado somente em treinamento, inferência sem refit; benchmarks caixa e comprar/manter com mesmo período e 20 USD. Contexto é diagnóstico, não sinal novo. |
| TradingAgents | Memória de risco datada por agente, fonte e amostra mínima; causalidade de ganhos/perdas não inventada. Sem autoridade de ordens para LLM. |
| Fincept | Contrato explícito de custos, stress 1x/2x/3x e comparação líquida. Sem módulos AGPL copiados; fila, funding e impacto continuam fora do OHLC. |
| Vibe | Função MIT congeladora já extraída com licença; snapshots, manifestos e hashes de sinais/dados. |

## Operação e reprodução

Executar python runner/replay_reconcile.py com ambiente de pesquisa (numpy/pandas/vectorbt + integração QuantLab já disponível). Resultado em work/public-feed/replay-reconciliation.json e arquivo datado em data/replay-reconciliation/. Sem broker ou escrita na carteira.

run-paper-learning.ps1 renova a comparação a cada 6 horas quando o job de aprendizado executa; falha encerra a etapa comparativa e não relaxa risco. Esta conferência cobre três famílias 4h; não certifica todas as estratégias, todos os gates de produção ou latência real. Modelos continuam sujeitos à validação cronológica existente. O replay piloto compartilha o contrato de custos, mas não é integralmente reconciliado pelo planner QuantLab.

GET /research/replay-comparison e /research/diagnostics expõem os relatórios com idade/available. URLs via frontend: http://127.0.0.1:8090/trade-api/research/replay-comparison e http://127.0.0.1:8090/trade-api/research/diagnostics. Ausência/idade não é tratada como aprovação.

Limites demo inalterados: até cinco posições, notional até 20 USD, gates de carteira e técnicos mantidos. Validação coincidente comprova contabilidade consistente, não rentabilidade. Não foram forçadas operações.
