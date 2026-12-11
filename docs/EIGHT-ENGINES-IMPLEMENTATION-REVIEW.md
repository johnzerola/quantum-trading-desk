# Oito repositórios: funções examinadas e adaptação

Revisão de código focada, 11/12/2026. Não é auditoria integral dos oito projetos nem benchmark financeiro. HEADs consultados, licenças, caminhos e hashes em EIGHT-ENGINE-SOURCES.json. Nenhum código baixado foi executado. LEAN e Backtrader usam README.rst/nomes distintos e tiveram código/licença consultados diretamente; ausência de README.md não é falha de acesso.

| Projeto | Código examinado | Útil para nosso sistema | Decisão nesta revisão |
|---|---|---|---|
| QuantConnect/Lean | Algorithm.Framework/Risk/MaximumDrawdownPercentPortfolio.py: manage_risk/get_total_drawdown_percent; MaximumDrawdownPercentPerSecurity.py | Pico marcado persistente, drawdown e cancelamento coerente de alocação | Adicionado relatório próprio de drawdown sobre equity registrada; não resetar pico ou liquidar sem teste. Limites existentes já vetam drawdown. Apache-2.0. |
| polakowo/vectorbt | vectorbt/portfolio/base.py: Portfolio.from_signals/from_orders, fees/slippage/cash_sharing | Comparação vetorizada e reconciliação independente de fills/custos | Não transplantado: Apache-2.0 com Commons Clause restringindo Sell. Motor pesquisa já tem adaptador vectorbt local; não confundir instalado com comparação independente aprovada. Revisar licença do uso/distribuição. |
| mementum/backtrader | backtrader/analyzers/tradeanalyzer.py: notify_trade | Estatísticas com comissão, direção, streaks e duração | Implementação própria em research_metrics.py: bruto/líquido/taxas/payoff/streak/tempo/long-short. Nenhum trecho GPL-3.0 copiado. |
| AI4Finance-Foundation/FinRL | finrl/meta/preprocessor/preprocessors.py: data_split, calculate_turbulence; env_stocktrading.py: step/_buy_stock/_sell_stock | Split cronológico, stress por regime e recompensa líquida de custos | Split independente com embargo e rejeição de datas repetidas, no research pack. RL/turbulence ficam para pesquisa; não instalar ambiente de ações como executor cripto sem adaptação. MIT. |
| microsoft/qlib | qlib/data/dataset/handler.py: fit_process_data e fit_start_time/fit_end_time; qlib/contrib/evaluate.py: risk_analysis | Separar fit de inferência e comparar custo/benchmark na janela correta | Partições temporais explícitas nos snapshots, sem mistura; não anualizar resultado curto de trades como se fosse retorno diário. MIT. |
| TauricResearch/TradingAgents | src/compute/risk.ts: riskOf; src/engine/memory.ts: Memory.notesContext; specs/agents/risk.md | Mínimo de amostra, notas datadas, limites e incerteza nos relatórios | Relatório marcado conserva lacunas e escopo; VaR/Sharpe não inferidos de poucos trades. LLM não recebe autoridade de ordens. O HEAD atual é TypeScript, diferente de versões Python antigas; não presumir API anterior. Apache-2.0. |
| Fincept-Corporation/FinceptTerminal | fincept-qt/scripts/Analytics/backtesting/base/costs.py: CostModel.commission/slippage_fractions; robustness.py: sample_combinations/objective_value | Contrato de custos, spread/impacto e robustez com orçamento de tentativas | Não copiar módulos AGPL-3.0 para nosso projeto nesta etapa. Fórmulas de custos já existem; auditor de trades agora expõe bruto, líquido e taxas claramente. Validação de fila/funding/impacto permanece pendente. |
| HKUDS/Vibe-Trading | agent/backtest/frozen.py: read_frozen_input; correlation.py; benchmark.py: total_return_over/returns_over | Snapshot imutável, hash, contenção de caminho, benchmark com mesmas datas e exposição correlacionada | Função read_frozen_input extraída sem alterações, com imports, commit, MIT LICENSE e NOTICE no diretório vendor. Usada e testada no pacote de pesquisa. Benchmark/calendário e correlação não foram copiados nesta etapa. |

## Código efetivamente adicionado

- runner/vendor/vibe_trading/frozen_input.py: função integral extraída do commit c7cd7c46a82762206e60f6db00f437e9456f9cdd, MIT. LICENSE e NOTICE preservados; não inclui fatores, fontes ou assets de terceiros do repositório.
- runner/research_metrics.py: implementação própria de métricas de trades, drawdown observado e partições cronológicas com embargo. Zero dependências novas.
- runner/research_pack.py: snapshot de candles públicos fechados e frescos, verificação SHA256 e função vendor, indicadores por agente/geração e drawdown das amostras reais do runner-audit.sqlite. Não altera saldo, ordens ou autorização.
- deploy/run-paper-learning.ps1: gera o pacote após o aprendizado/backup. Arquivo local work/public-feed/research-pack.json; snapshots mantidos em data/research-snapshots/. Não exige aba aberta. Falha no relatório não relaxa risco.
- Cinco testes cobrem corrupção/escape, custos, long-short, drawdown com lacuna e separação temporal.

A curva marcada começa quando a auditoria foi implantada. Drawdown reportado pertence somente a essa janela observada, não ao histórico total desde os US$10 mil. Lacunas são expostas e podem ocultar perda máxima maior. Sete operações antigas sem detalhes continuam apenas na reconciliação agregada; não inventar estatísticas individuais.

## Prioridades seguintes

1. Reconciliação independente entre nosso replay e LEAN/vectorbt/Backtrader com exatamente os mesmos candles, custos, timestamp e regras de fill. Discordância bloqueia promoção.
2. Benchmark caixa/comprar-manter no mesmo período e notional; não comparar estratégia de US$20 com carteira inteira de BTC.
3. Correlação e risco condicional BTC/ETH antes de aumentar diversificação. Não assumir que trocar o ticker reduz risco.
4. Notícias/LLM: memória com fonte/data e avaliação, sem credencial ou execução. Debate de agentes não é prova de vantagem estatística.
5. RL FinRL/Qlib somente com dataset maior, baseline simples e final intocado. Aguardar dados reais novos; copiar estratégia não produz lucratividade automaticamente.

Nada nesta revisão promove as candidatas reprovadas, aumenta o orçamento de perdas ou demonstra melhora de retorno. O ganho comprovado é reprodutibilidade, transparência de custos e qualidade de diagnóstico.

## Atualização: comparação executada

A prioridade 1 foi executada com vectorbt e planner independente. Ver [contrato, resultados e limitações](REPLAY-RECONCILIATION.md). Benchmark, fit separado da inferência e memória de risco datada foram acrescentados nesta etapa. Não implica instalação integral dos oito frameworks.
