# Intervalo sem entradas e busca de oportunidades

Auditoria de 12h: aproximadamente 725 ciclos registrados, um ciclo com erro de cotação. Última entrada às 05:01 BRT; leitura por volta de 13:48 mostrou ~8,8 horas sem entradas. Houve nove entradas e dez saídas estratégicas nas últimas 24h. Operação contínua não significa posição aberta continuamente.

Contagens por agente/ciclo (não probabilidades nem oportunidades independentes): ~4.356 vetos por limites swing, 2.414 por falta de sinal, 2.709 por volume e 700 por tendência/regime. Famílias e vetos se repetem; contexto é de cada observação. Parte dos registros antigos de sucesso era stale em agentes já retirados; não confundir com sinal ignorado no executor.

## Melhorias aplicadas

- Pilotos experimentais fixos procuram sinal em BTC e ETH, com as MESMAS regras de médias/rompimento, volume, contexto 4h, custos, freshness, cooldown, risco de portfólio e perda diária.
- Escolhem no máximo uma oportunidade por agente; havendo ambas, preferem o ativo de menor exposição já aberta. Uma posição por agente, até cinco no total, até US$20 por entrada. Não amplia capital, orçamento de perda ou teto de exposição.
- Modelos aprendidos continuam BTC-only porque seus dados de validação são BTC. Não extrapolar silenciosamente para ETH.
- Diagnósticos zerados a cada ciclo e razões explícitas de retirada, posição existente, vaga cheia e bloqueio de portfólio. Ausência de sinal não aposenta operador nem força ordem.
- Pares adicionais além de BTC/ETH não foram ativados sem coleta/validação próprias. Swing 4h ainda aguarda qualificação; não liberar stops maiores para preencher horários.

## Pesquisa contínua

Comparativo de 4h atualizado e arquivado. RSI/MACD e regras existentes continuam sem promoção. Arquivo data/regime-research/prospective-boundaries.json fixa a última vela observada no início desta etapa. Relatórios passam a mostrar número de velas posteriores e, após 31 velas novas, comparação prospectiva com custos 1x/2x/3x. Relatórios crescentes são dependentes: não equivalem a tentativas independentes ou evidência estatística suficiente. Os mínimos de trades e a equivalência dos filtros de produção continuam necessários.

Registros: work/reviews/no-entry-analysis-2026-12-11.json e work/public-feed/regime-research.json; futuras decisões e mudanças financeiras seguem no ledger/auditoria. Nenhuma compra técnica extra foi gerada.
