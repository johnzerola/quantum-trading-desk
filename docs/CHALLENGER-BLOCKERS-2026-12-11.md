# O que impede aprovação e operação

Leitura de 11/12 às 14:21 BRT: core saudável, último ciclo há ~3 segundos, automação habilitada, 459 registros, equity fictício US$9978,69555094408 e zero novas entradas desde a atualização das 13:49. A janela pós-atualização tem aproximadamente 32 minutos; não é um teste longo de frequência.

Bloqueios atuais: pilotos com volume baixo ou ausência de confirmação em BTC/ETH; Pulsar sem sinal original; Lyra com stop/alvo fora dos limites originais. Retirados continuam fora. Nada indica parada do ciclo nesta leitura.

## Correção da interpretação de aprendizado

As 12 candidatas congeladas falharam no desenvolvimento: todas tiveram menos de 30 trades de validação; 11 tiveram resultado zero ou negativo. A única positiva teve uma operação. Elas não estão apenas aguardando: esperar dados futuros NÃO muda seu resultado histórico congelado. Estado corrigido para REJECTED_DEVELOPMENT, com blockers e nextAction explícitos. A regra anterior WAITING_OR_REJECTED ocultava essa distinção.

Uma candidata que passa no desenvolvimento ainda precisa 30 trades posteriores ao congelamento, resultado líquido positivo, superar o baseline, permanecer positiva com custos dobrados e bootstrap inferior positivo. Menos de 31 novas velas nem sequer permite iniciar o replay prospectivo; isso NÃO equivale a 30 trades nem a prazo garantido de aprovação. Sem observações finais, não afirmar que perdeu nesse período.

## Melhoria nos testes, preservação e próximos experimentos

Corrigida a modelagem do estresse: aumentar custos mantém o notional base fixo, em vez de reduzi-lo, para não mascarar perdas. Risco real do demo e parâmetros do executor não foram alterados.

Velas fechadas 15m/4h passam a ser arquivadas por símbolo/timeframe em SQLite, imutáveis, com divergência explícita em revisão da fonte. O crescimento da amostra permite futuros experimentos separados; não aumenta artificialmente a amostra das candidatas atuais nem reaproveita seu final para escolher parâmetros.

O banco das candidatas foi incluído no backup diário verificado e sem pruning. Nenhuma estratégia operacional foi promovida nesta correção. Aprendizes dos pilotos e candidatas continuam agendados; alterações futuras precisam novos experimentos identificados, não apagar perdas ou renomear uma candidata fracassada como vencedora.
