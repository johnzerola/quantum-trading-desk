# Comparativo de 50 projetos — 08/12/2026

Escopo: consulta atual de metadados e READMEs de 50 repositórios públicos, fixados por commit com SHA256 em `PUBLIC-PROJECTS-50-2026-12-08.json`. Inclui bots, bibliotecas de pesquisa, dados, observabilidade e ferramentas quânticas; não são 50 bots equivalentes, auditorias integrais do código ou benchmarks de rentabilidade. Nenhuma taxa de acerto anunciada foi aceita como evidência de retorno futuro. Licença é a identificação da API GitHub, não parecer jurídico; NOASSERTION exige ler os termos. Não copiamos código dos projetos.

## Decisões para este projeto

1. Um único executor e ledger; agentes e motores produzem propostas, nunca caixas concorrentes sobre o mesmo saldo.
2. Preservar até cinco operadores e revisão após três perdas líquidas consecutivas. Reserva precisa validação separada; trocar geração/parâmetros não prova aprendizado.
3. Priorizar registro de decisões, dados frescos, integridade, custos e série marcada de equity. Só depois walk-forward/purging/embargo, custo estressado e comparação com caixa/comprar-manter.
4. Comparar estratégias por estilo e regime, não escolher apenas maior win rate. Amostras pequenas não qualificam automaticamente reservas. Registrar todas as tentativas para reduzir viés de seleção.
5. RAG de fontes datadas e IA local podem explicar notícias e decisões. Treinar/fine-tunar modelo não é prioridade sem dados e avaliação que demonstrem ganho.

## Computação quântica e Monte Carlo

Rust acelera algoritmos clássicos e melhora controle de recursos; não torna o computador quântico. Monte Carlo com 10 mil ou 100 mil caminhos reduz erro de amostragem dentro do modelo, mas não corrige hipóteses erradas nem descobre o futuro. O diagnóstico implementado usa 10 mil reamostragens em blocos dos trades fechados, com semente, custos e intervalo da média. Isso não é simulação de preço antes de cada ordem nem probabilidade de ganhar a próxima entrada.

[Egger et al.](https://arxiv.org/abs/2006.14510) discutem aplicações e desafios em simulação, otimização e aprendizado. A [documentação Qiskit Finance](https://qiskit-community.github.io/qiskit-finance/tutorials/03_european_call_option_pricing.html) trata precificação sob distribuição assumida e informa que o projeto está arquivado. Minha inferência para nosso caso: primeiro comparar o melhor método clássico; pesquisa quântica deve ficar isolada, medir qualidade/tempo/custo de ponta a ponta e não controlar ordens. Não há demonstração de vantagem quântica para este bot.

## Melhorias implementadas nesta revisão

- CLI `runner/strategy_evidence.py`: GET loopback, sem credenciais ou mutações. Reconcilia P&L detalhado mais ajuste agregado; não inventa as sete operações faltantes.
- Resultado por agente e estratégia, taxas, expectativa, profit factor, custo de taxas duplicado e intervalo bootstrap em blocos. Nenhuma promoção automática ou promessa de retorno.
- Revisão da regra de três perdas, máximo cinco agentes distintos, preservação de posições abertas; substituição continua uma sugestão.
- Auditoria de um dia inteiro de diários por streaming, incluindo arquivos maiores que 3MB. Diferencia processo ativo, cobertura e amostras saudáveis; sinaliza ausência prolongada de entradas e mostra vetos atuais.
- Drawdown máximo permanece indisponível sem curva marcada confiável. Não é substituído pelo prejuízo atual.
- Testes unitários e CI independente, sem acesso à conta ou servidor local.

Execução: `python runner/strategy_evidence.py --paths 10000`. Testes: `python -m unittest discover -s runner -p test_strategy_evidence.py -v`. Não requer pip install. O relatório vai para `work/reviews/`, fora do Git.

## Correção operacional identificada

O endpoint local `/runtime/coverage` descartava silenciosamente o diário acima de 3MB, tamanho normal de um dia. A cópia de trabalho agora admite até 32MB e informa dias ignorados. O módulo `runtime-coverage.ts` distingue cobertura de amostras de evidência saudável. Essa alteração do runner precisa build/reinício validado para alcançar o processo já carregado; não confundir código editado com deploy.

Dados frescos e ciclo funcionando não implicam entrada obrigatória por hora. No diagnóstico, o veto 4h rejeitou volume insuficiente e compras contra a tendência; alguns stops originais QuantLab superam o teto do demo. A proposta de testar parâmetros menores/timeframes alternativos fica em pesquisa, com custos e período novo, antes de mudar os gates. Forçar negócios para preencher horários prejudica a avaliação.

## Comparativo individual

| # | Projeto | Estado GitHub | Licença informada | Adaptação proposta |
|---|---|---|---|---|
| 1 | [freqtrade/freqtrade](https://github.com/freqtrade/freqtrade) | Não arquivado | GPL-3.0 | Validar vazamento de futuro e warm-up; referência principal de dry-run. |
| 2 | [ccxt/ccxt](https://github.com/ccxt/ccxt) | Não arquivado | MIT | Um conector normalizado por corretora; separar dados, sandbox e execução. |
| 3 | [nautechsystems/nautilus_trader](https://github.com/nautechsystems/nautilus_trader) | Não arquivado | LGPL-3.0 | Replay determinístico e mesmo contrato de estratégia entre pesquisa e execução. |
| 4 | [hummingbot/hummingbot](https://github.com/hummingbot/hummingbot) | Não arquivado | Apache-2.0 | Modelar spread, inventário e ordens; market making exige livro e fila. |
| 5 | [jesse-ai/jesse](https://github.com/jesse-ai/jesse) | Não arquivado | MIT | Unificar custos, parâmetros e gráficos de cada estratégia. |
| 6 | [Drakkar-Software/OctoBot](https://github.com/Drakkar-Software/OctoBot) | Não arquivado | GPL-3.0 | Orquestrar pesquisa e paper sem misturar saldos de instâncias. |
| 7 | [QuantConnect/Lean](https://github.com/QuantConnect/Lean) | Não arquivado | Apache-2.0 | Usar motor independente para reconciliação de backtests; não adicionar outro executor ao mesmo caixa. |
| 8 | [enarjord/passivbot](https://github.com/enarjord/passivbot) | Não arquivado | Unlicense | Testar risco de inventário, alavancagem e liquidação; não copiar retorno anunciado. |
| 9 | [Superalgos/Superalgos](https://github.com/Superalgos/Superalgos) | Não arquivado | Apache-2.0 | Aproveitar desenho visual de estratégias e fluxo de dados; manter ledger central. |
| 10 | [AI4Finance-Foundation/FinRL](https://github.com/AI4Finance-Foundation/FinRL) | Não arquivado | MIT | RL somente em sandbox com baseline, sementes e períodos novos. |
| 11 | [microsoft/qlib](https://github.com/microsoft/qlib) | Não arquivado | MIT | Registro de experimentos, fatores e separação cronológica de pesquisa. |
| 12 | [vnpy/vnpy](https://github.com/vnpy/vnpy) | Não arquivado | MIT | Adaptadores e eventos tipados; escolher os necessários para cripto. |
| 13 | [mementum/backtrader](https://github.com/mementum/backtrader) | Não arquivado | GPL-3.0 | Comparar regras com um segundo motor de eventos e custos equivalentes. |
| 14 | [kernc/backtesting.py](https://github.com/kernc/backtesting.py) | Não arquivado | AGPL-3.0 | Baseline simples reproduzível; revisar AGPL antes de incorporar código. |
| 15 | [polakowo/vectorbt](https://github.com/polakowo/vectorbt) | Não arquivado | NOASSERTION | Varredura vetorizada para pesquisa, com controle de múltiplas tentativas; licença exige revisão. |
| 16 | [pmorissette/bt](https://github.com/pmorissette/bt) | Não arquivado | MIT | Comparar alocação de portfólio com comprar/manter e caixa. |
| 17 | [stefan-jansen/zipline-reloaded](https://github.com/stefan-jansen/zipline-reloaded) | Não arquivado | Apache-2.0 | Validar calendário e tratamento de dados antes de usar como comparação. |
| 18 | [nkaz001/hftbacktest](https://github.com/nkaz001/hftbacktest) | Não arquivado | MIT | Modelar fila e latência somente quando houver dados L2 adequados. |
| 19 | [gbeced/pyalgotrade](https://github.com/gbeced/pyalgotrade) | Arquivado | NOASSERTION | Projeto arquivado: referência histórica, não nova dependência operacional. |
| 20 | [mhallsmoore/qstrader](https://github.com/mhallsmoore/qstrader) | Não arquivado | MIT | Referência de separação entre alocação, execução e contabilização. |
| 21 | [quantopian/alphalens](https://github.com/quantopian/alphalens) | Não arquivado | Apache-2.0 | Analisar qualidade de fatores; ações e cripto exigem adaptações de dados. |
| 22 | [stefan-jansen/empyrical-reloaded](https://github.com/stefan-jansen/empyrical-reloaded) | Não arquivado | Apache-2.0 | Padronizar métricas de retorno e risco com definições explícitas. |
| 23 | [ranaroussi/quantstats](https://github.com/ranaroussi/quantstats) | Não arquivado | Apache-2.0 | Gerar relatórios de equity e drawdown a partir de série marcada, não de taxa de acerto. |
| 24 | [PyPortfolio/PyPortfolioOpt](https://github.com/robertmartin8/PyPortfolioOpt) | Não arquivado | MIT | Explorar limites de correlação e covariância; não otimizar amostras pequenas. |
| 25 | [dcajasn/Riskfolio-Lib](https://github.com/dcajasn/Riskfolio-Lib) | Não arquivado | BSD-3-Clause | CVaR e cenários de perdas extremas como veto de risco, sem promessa de lucro. |
| 26 | [skfolio/skfolio](https://github.com/skfolio/skfolio) | Não arquivado | BSD-3-Clause | Validação e testes de estresse de portfólio; impedir vazamento temporal. |
| 27 | [bashtage/arch](https://github.com/bashtage/arch) | Não arquivado | NOASSERTION | Bootstrap em blocos e testes contra benchmark considerando múltiplas estratégias. |
| 28 | [Lumiwealth/lumibot](https://github.com/Lumiwealth/lumibot) | Não arquivado | GPL-3.0 | Comparar contrato de backtest/paper/live; não ligar corretora real no demo. |
| 29 | [TA-Lib/ta-lib-python](https://github.com/TA-Lib/ta-lib-python) | Não arquivado | BSD-2-Clause | Indicadores com período de aquecimento e testes de valores finitos. |
| 30 | [bukosabino/ta](https://github.com/bukosabino/ta) | Não arquivado | MIT | Baseline transparente de indicadores, sem tratar indicador como probabilidade. |
| 31 | [tradingview/lightweight-charts](https://github.com/TradingView/lightweight-charts) | Não arquivado | Apache-2.0 | Preço e marcador de execução separados; mostrar custo e horário exatos. |
| 32 | [binance/binance-connector-python](https://github.com/binance/binance-connector-python) | Não arquivado | MIT | Conector oficial com limites e reconciliação; credenciais fora do navegador. |
| 33 | [JKorf/Binance.Net](https://github.com/JKorf/Binance.Net) | Não arquivado | MIT | Referência alternativa de contratos e rate limits; evitar outro stack sem necessidade. |
| 34 | [bmoscon/cryptofeed](https://github.com/bmoscon/cryptofeed) | Não arquivado | NOASSERTION | Coleta WebSocket com timestamps, reconexão e dados perdidos explícitos. |
| 35 | [bmoscon/cryptostore](https://github.com/bmoscon/cryptostore) | Não arquivado | NOASSERTION | Backpressure, armazenamento e observabilidade de atraso de dados. |
| 36 | [TauricResearch/TradingAgents](https://github.com/TauricResearch/TradingAgents) | Não arquivado | Apache-2.0 | Debate de agentes consultivo com fontes; não substituir validação quantitativa. |
| 37 | [AI4Finance-Foundation/FinRobot](https://github.com/AI4Finance-Foundation/FinRobot) | Não arquivado | Apache-2.0 | Papéis e relatórios financeiros com orçamento e ferramentas limitadas. |
| 38 | [AI4Finance-Foundation/FinGPT](https://github.com/AI4Finance-Foundation/FinGPT) | Não arquivado | MIT | Sentimento específico de domínio com avaliação datada; não treinar agora sem corpus. |
| 39 | [openbq-org/OpenBB](https://github.com/OpenBB-finance/OpenBB) | Não arquivado | NOASSERTION | Camada de dados padronizada; rever termos de cada fornecedor. |
| 40 | [tensortrade-org/tensortrade](https://github.com/tensortrade-org/tensortrade) | Não arquivado | Apache-2.0 | Ambiente RL com custos, recompensa e períodos novos separados. |
| 41 | [AI4Finance-Foundation/ElegantRL](https://github.com/AI4Finance-Foundation/ElegantRL) | Não arquivado | NOASSERTION | Paralelismo de treino somente após perfil de CPU/RAM e baseline. |
| 42 | [optuna/optuna](https://github.com/optuna/optuna) | Não arquivado | MIT | Otimização com orçamento de tentativas e holdout final intocado. |
| 43 | [mlflow/mlflow](https://github.com/mlflow/mlflow) | Não arquivado | Apache-2.0 | Trilha de parâmetros, versões, dados e resultados; evitar promover só o vencedor. |
| 44 | [evidentlyai/evidently](https://github.com/evidentlyai/evidently) | Não arquivado | Apache-2.0 | Alertas de deriva de dados e desempenho; não confundir deriva com sinal de compra. |
| 45 | [prometheus/prometheus](https://github.com/prometheus/prometheus) | Não arquivado | Apache-2.0 | Heartbeat, atraso de ciclo e falhas de persistência como métricas. |
| 46 | [grafana/grafana](https://github.com/grafana/grafana) | Não arquivado | AGPL-3.0 | Painel de métricas reais; escritório 3D deve refletir eventos do backend. |
| 47 | [Qiskit/qiskit](https://github.com/Qiskit/qiskit) | Não arquivado | Apache-2.0 | Experimento quântico isolado com custo e baseline clássico; sem vantagem assumida. |
| 48 | [qiskit-community/qiskit-finance](https://github.com/qiskit-community/qiskit-finance) | Arquivado | Apache-2.0 | Arquivado: não instalar no executor; usar apenas como referência científica. |
| 49 | [PennyLaneAI/pennylane](https://github.com/PennyLaneAI/pennylane) | Não arquivado | Apache-2.0 | Pesquisa híbrida quântica/classica isolada; comparar tempo total e qualidade. |
| 50 | [HQSquantumsimulations/qoqo](https://github.com/HQSquantumsimulations/qoqo) | Não arquivado | Apache-2.0 | Representação de circuitos com núcleo Rust; não converte PC em computador quântico. |
