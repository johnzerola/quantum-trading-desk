# Roadmap — rodada "sistema de trade completo (sem Cloud)"
## Ciclo contínuo e desempenho ao vivo — 2026-11-22
- [x] Agentes ligados voltam a operar ~1 min após cada ganho/perda, também sem sinal (navegador e motor 24h).
- [x] Tela Desempenho: acertos, perdas, ROI, estado e trocas de estratégia ao vivo; teste da troca após 5 operações ruins.
- [ ] Configurar Banco/Motor com o endereço real da VPS — aguarda o endereço /health do usuário.
## Motor 24h, Banco e táticas por IA — 2026-11-22
- [x] Permitir entrada virtual imediata de todos os agentes, cada um com sua estratégia, preço real e limites de risco.
- [x] Criar dentro do Banco saldo virtual, comprar/vender, fechar posições e histórico de ordens.
- [x] Preparar motor virtual persistente para VPS com Docker, retomando após reinício e sem ordens reais; implantação na VPS fica a cargo do usuário.
- [x] Gerar um lote de estratégias com IA a partir dos livros e aplicar uma tática distinta a cada agente.
- [x] Testar regras e fluxo completo no navegador/celular, sem ordens reais; 178 testes, sete entradas, saída/recompra e comparação 7 × 1 validados; registrar handoff.
## Comparação de agentes por estratégia — 2026-11-22
- [x] Criar tela com seleção de agentes/estratégias, ranking de saldo final e ganho relativo ao saldo inicial.
- [x] Exibir curvas percentuais comparáveis com candles reais e custos compartilhados, sem alterar a Carteira.
- [x] Testar cálculos, navegação e fluxo completo no navegador/celular sem ordens reais; registrar handoff.
## Estratégias por agente e IA parametrizada — 2026-11-22
- [x] Criar tela de estratégias manuais com nome, regras de entrada/saída, stop, meta, tempo e aplicação por agente, sem IA.
- [x] Gerar estratégias completas sob demanda com IA, validar parâmetros e permitir salvar/aplicar sem execução automática.
- [x] Simular meses com candles reais por agente e estratégia, mostrando saldo acumulado individual sem alterar a Carteira.
- [x] Testar regras, IA, histórico por agente e fluxos no navegador/celular sem ordens reais; registrar handoff.
## Agentes, IA e validação histórica — 2026-11-22
- [x] Entrada/saída virtual por agente com stop-loss, take-profit e automação explícita, sempre com preço real e risco obrigatório.
- [x] Análise de cripto sob demanda via AI Gateway, com contexto de Mercado/Monte Carlo/notícias, sinais estruturados e sem execução automática da IA.
- [x] Estratégias candidatas testadas antes de uso, pesquisa/RAG e skills documentadas sem promessas de rentabilidade.
- [x] Conferir simulação de meses/anos com candles Binance reais, crescimento e impacto por operação.
- [x] 155 testes, IA/laboratório/histórico no navegador, dois agentes independentes no celular, zero ordens reais e handoff.
## Histórico, meses/anos e resultados — 2026-11-22
- [x] Simulação isolada com candles diários Binance reais até 5 anos, saldo composto, curva líquida e impacto de cada operação; decisões no fechamento executadas na abertura seguinte.
- [x] Tela Operações com filtros de agente/estado/origem/ativo, entradas, saídas UTC, quantidade, custos e resultado; histórico em lotes de 25.
- [x] Posição atual neutra separada de líquido acumulado encerrado dos personagens; 146 testes e navegador com 3 anos reais, operação virtual, filtros e celular, zero ordens reais.
## Desempenho e executor virtual — 2026-11-21
- [x] Reduzir trabalho repetido: preços agrupados a 1 Hz, cálculos memorizados, agrupamento linear do placar, histórico em lotes de 20 e demonstrações a cada 10s.
- [x] Executor virtual opcional com médias 5/20 em candles reais, entradas/saídas, risco e custos, sem ordens reais; pausa e recarga não retomam automaticamente.
- [x] Testes das regras, LONG manual e SHORT automático no navegador com Binance real, falha de preço sem fechar posição, celular sem overflow e handoff.
## Faixas, acompanhamento e análise
- [x] Revalidar faixas e ativos no navegador; corrigidas reabertura ao rolar e distância do loop, stream preservado e zero ordens.
- [x] Faixas contínuas, manchetes recolhidas após um tempo e ambas ocultas ao rolar; permitir reabrir.
- [x] Escolher criptoativo no escritório e compartilhar contexto com Mercado/Monte Carlo sem fabricar operações.
- [x] Monte Carlo com 10.000 caminhos, revisão matemática e testes.
- [x] Referências gratuitas verificadas, comparação de motores/agentes sem promessas de rentabilidade.
- [x] Verificação no navegador e handoff.
- [x] Reddit: limitações visíveis na interface, cache preservado, Mastodon independente
- [x] Placar dos agentes (acerto, lucro acumulado, maior queda)
- [x] Controle de risco obrigatório (tamanho máx., perda máx. do dia, trava de emergência)
- [x] Operação simulada com saldo virtual a preços reais
- [x] Teste em dados passados no Monte Carlo
- [x] Notícias com sentimento por moeda e agente que usou
- [x] Atualizar pacotes com falhas conhecidas
- [x] Revisar os "6 pontos sem verificação de tipos"
- [x] Testes: notícias e lucro/prejuízo
- [x] Persistência pré-programada para banco futuro (sem login/banco agora)
# Office upgrade
## Correção de circulação
- [x] Testar 8 cruzamentos opostos em portas/corredores Manual/Autônomo; corrigir recuo e colisão contínua, refinar indicadores e conferir celular, preços ao vivo e zero ordens.
- [x] Suavizar curvas, aceleração e passos; 38 testes e navegação desktop/celular passaram, mantendo validação contínua de colisão e zero ordens.
- [x] Sincronizar obstáculos com móveis, corrigir chegada/saída dos assentos e validar circulação sem atravessar objetos; 112 testes e percurso cadeira → descanso no navegador passaram, zero ordens.
## Identidade dos personagens e resultado
- [x] Diferenciar personagens com roupas, proporções e acessórios, preservando modelo compartilhado.
- [x] Destacar resultados líquidos de operações abertas, sem inventar números; testes positivo, negativo, zero e sem preço passaram.
- [x] Validar no navegador desktop/celular com operações isoladas e registrar handoff.
## Remodelação fiel à imagem
- [x] Remodelar salas, recepção, jardim central, café e estações inspirado na imagem; sincronizar obstáculos e assentos.
- [x] Verificar enquadramento desktop/celular, movimento, controles e dados preservados; registrar handoff.
## Trace Office 2.0 — referência enviada
- [x] Navegação A* com obstáculos e passagem de portas; transições de sentar e levantar.
- [x] Computadores e interações básicas de reunião/café ligados aos estados, sem inventar resultados financeiros.
- [x] Melhorias do ambiente inspirado na referência, placas, superfícies e notificações por eventos; não é reprodução integral da imagem.
- [x] Testes das regras, verificação desktop/celular e handoff; preservar controles e modos leves.
- [x] Personagens GLB articulados Quaternius CC0 obtidos de espelho público verificado; bonecos procedurais substituídos.
- [x] Reduce office rendering and label-update overhead; verified walking, pause/resume, zoom and navigation on desktop/mobile.
- [x] Build interactive 3D office with walking characters, opening doors and idle lounge.
- [x] Add external-backend task delegation, conversations and operation results; disconnected actions are demonstrations.
- [x] Improve Monte Carlo progress, error recovery and execution feedback.
- [x] Add navigation preloading, periodic RSS refresh and external X market searches.
- [x] Verify office, simulation and real market updates on desktop/mobile.
- [ ] Live X feed and actual AI execution: blocked by official X access and the user's agent-system connection.
- [x] Test Market charts and complete Monte Carlo without real orders; fixed stale errors, connection indicator and reset/discard state.
- [ ] Connect official X market news with source/time and access requirements; connection card declined.
- [x] Improve office decoration and animation: seated typing agents, received asset/P&L above characters, explicit DEMO labels and uncluttered mobile labels.- [x] Economy render mode, Nubank/Apple-style visual refresh, mobile bottom nav, hide-values toggle, keyboard shortcuts, autonomous agents with operating balloons.
- [x] On-demand AI office summary (descriptive only, real vs demo labelled); refreshed typography, icons, bars and buttons; Mercado/Notícias/Monte Carlo/Integração cards match the office.
## Pares, horizontes e posições
- [x] Laboratório BTC/ETH/BNB × day/swing com IA aplicada por agente e comparação 1/3/6/12 meses com saldo mensal.
- [x] Saldo acumulado mensal do motor 24h atualizado sem recarregar (aparece quando o motor estiver conectado).
- [x] Gráficos das posições abertas com stop-loss e take-profit no Banco.
- [ ] Motor 24h na VPS: aguarda o usuário implantar e configurar o endereço.
