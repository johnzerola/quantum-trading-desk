# Estratégias por agente

## O que será criado
- Nova tela **Estratégias**, sem IA: criar, nomear, editar, duplicar e excluir regras de médias, RSI ou rompimento; configurar direção, stop-loss, take-profit, tempo máximo e valor virtual.
- Aplicação explícita de uma estratégia a cada agente. A automação continua opcional, pausada após recarregar e limitada a saldo virtual.
- Geração sob demanda de uma estratégia completa pela IA, com parâmetros válidos e evidências. O usuário revisa, salva e aplica; a IA nunca opera sozinha.
- Simulação de meses com candles diários reais da Binance para todos os agentes ou um agente selecionado, usando sua estratégia e mostrando saldo inicial/final, retorno, queda, operações e curva individual.

## Regras técnicas
- Motor único e puro para sinais e saídas, compartilhado entre automação e histórico; decisões em candles fechados e preenchimento histórico na abertura seguinte.
- Taxas, slippage e risco da Carteira aplicados ao histórico; stops, metas e tempo respeitados sem olhar o futuro.
- Persistência local versionada para estratégias e vínculos, preparada para futura troca por banco.
- Históricos isolados da Carteira e do placar real dos agentes; nenhuma ordem real.

## Verificação
- Testes unitários para validação, sinais, stops/metas/tempo, custos, isolamento temporal e saldos independentes.
- Teste no navegador: criar estratégia sem IA, gerar uma com IA, aplicar a agentes e simular meses; conferir celular e bloquear chamadas de ordens reais.
- Atualizar documentação, roadmap e handoff para Codex/Claude.
