# Swing demo e 30 cadastros — 22/12/2026

O pedido foi duplicar os 15 agentes para 30, mantendo reserva e no máximo cinco posições simultâneas. São perfis de estratégias, não 30 LLMs independentes. Novas entradas continuam limitadas a US$ 5, com redução pelo risco e uma única carteira.

## Configuração

| Agente ou grupo | Nova entrada | Gestão |
| --- | --- | --- |
| Atlas | Tendência LONG em 1h, confirmada em 15m | Stop ATR, alvo líquido e prazo máximo de 24h |
| Boreal | Tendência SHORT em 1h, confirmada em 15m | Mesmos limites, direção oposta |
| Orion | Rompimento em 4h, confirmado em 15m | Contexto 4h e risco existentes |
| Doze QuantLab existentes | Regras originais de 15m ou 4h | Prazo máximo de 24h em novas posições |
| Quinze novos perfis | Pesquisa/reserva em 15m, 1h ou 4h | Sem autoridade de execução por simples cadastro |

Os pilotos usam EMA 20/50/200, ATR 14 e volume de pelo menos 80% da média anterior. Stop de duas vezes ATR, mínimo de 0,5%; stops acima de 5% são recusados, não encurtados. Alvo de duas vezes o stop, dentro de 0,9% a 15%. O orçamento estimado de stop é US$ 0,20, incluindo o custo base estimado de 0,30%. Tamanho: min(5, 0.20 / ((stopPct + 0.30) / 100)). Gaps podem ultrapassar esse orçamento.

Posições antigas conservam stop, alvo e prazo gravados na entrada. O rodízio e as retiradas anteriores são preservados. Modelos QuantLab antigos são recusados para novas entradas até revalidarem o horizonte de 24h. O aprendizado de 1 minuto continua em pesquisa e não pode substituir as regras dos pilotos swing.

As quinze reservas não foram transformadas em estratégias comprovadas: são cadastros com identificadores distintos, fora da lista permitida de executores. Qualificação e rotação automática das novas reservas ainda exigem desenvolvimento e validação próprios. O swing atual é um experimento de saldo fictício autorizado pelo usuário.

## Dados e comparação líquida

O observador swing_io.py consulta BTC e ETH em 15m, 1h e 4h. Usa velas fechadas, trava de processo e atualização a cada 60 segundos após a coleta. Não importa broker, credenciais ou carteira. Ausência de dados frescos bloqueia novas entradas swing sem voltar ao sinal de 1 minuto. O watchdog supervisiona o processo; erros ficam em logs próprios. Dependências isoladas em work/swing-libs.

A cada seis horas, o observador pode produzir uma comparação histórica simplificada de tendência EMA. Resultados iniciais em USD, com entradas de até US$ 5:

| Par | Intervalo | Custos 1x | Custos 2x | Custos 3x |
| --- | --- | ---: | ---: | ---: |
| BTC | 15m | -0,558 | -1,554 | -5,371 |
| BTC | 1h | -0,558 | -0,914 | -1,440 |
| BTC | 4h | +1,614 | +1,064 | +0,857 |
| ETH | 15m | -0,602 | -1,071 | -2,071 |
| ETH | 1h | -0,696 | -1,042 | -1,694 |
| ETH | 4h | +1,167 | +0,889 | +0,514 |

São diagnósticos históricos, não novas ordens na carteira. As janelas têm durações diferentes; não comparar o P&L absoluto como se fossem as mesmas datas. O estudo não inclui toda a confirmação 15m e todos os gates do executor. O resultado positivo em 4h não prova vantagem futura nem aprova estratégia automaticamente. Dados congelados e hashes ficam em data/swing-review; resumo público em SWING-COST-REVIEW-2026-12-22.json.

## Testes e ativação

Passaram 11 testes Bun de swing, cadastro e QuantLab, quatro testes Python de sinal, risco, timestamps e lacunas, além do build do núcleo. O observador está coletando seis sinais públicos. Não houve reinicialização do saldo nem ordem forçada.

O bundle novo está em runner/dist/paper-server.js. O processo SYSTEM atual conserva a versão anterior até o próximo reinício administrativo. O usuário pode executar deploy/restart-core-reviewed-admin.ps1 no PowerShell administrador; não é necessário reiniciar a ponte QuantLab para o observador independente. Confirmar um novo /health.startedAt, /operators.totalSeats igual a 30 e /research/swing disponível antes de declarar a alteração ativa.
