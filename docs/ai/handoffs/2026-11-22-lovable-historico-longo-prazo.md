---
agent: lovable
date: 2026-11-22
title: Histórico de operações, meses e anos e resultado acumulado
status: done
---
- Nova /operacoes, navegação desktop/celular e link na simulação. Livro de operações com filtros de agente, origem, estado e ativo; entrada/saída, horários UTC, quantidade, taxas, líquido e impacto no saldo realizado virtual.
- Aba Meses e anos carrega módulo sob demanda e páginas sequenciais de candles diários Binance (até 5 anos). SMA 5/20 fechada decide próxima abertura; saldo composto por exposição, teto/risco/taxas/slippage compartilhados e saída no fim do período. Curva marca posição líquida; resultados isolados, nunca gravados na Carteira/placar dos agentes.
- office-state separa posição aberta, resultado aberto e acumulado líquido das encerradas. Acumulado segue visível ao selecionar um agente sem posição; fonte mista e preços ausentes são identificados. Notificação encerrada usa o P&L daquela operação, não outra posição.
- Verificação: 146 testes passaram, build OK; navegador com BTC 2023-11-23–2026-11-21 (1095 dias, 30 operações), curva +5,71%/10.570,60 USDT neste recorte. É resultado histórico, não projeção ou garantia. Carteira permaneceu intacta.
- Navegador também abriu/fechou virtual com Binance real, confirmou livro e filtro, selecionou Executor sem posição com prejuízo acumulado −0,30 USDT, conferiu 390px sem overflow, stream contínuo e zero POST /orders/erros. Dados de teste não inseridos no feed.
- Limites: SMA long-only por regras, não IA adaptativa; candles somente após listagem do ativo, período disponível explícito. Histórico rodado fica na aba durante a visita, não é persistido. Sem Cloud ou serviços pagos.