# Direção acordada — operação e pesquisa contínuas

Pedido do usuário em 08/12/2026: avaliar cripto continuamente, fazer compras e vendas automáticas com saldo fictício, comparar resultados por operador e melhorar estratégias a partir de perdas e acertos.

## Execução

- PAPER_ONLY, preços reais frescos, custos e persistência no ledger principal. Sem corretora real, credenciais ou promessa de lucro.
- Até cinco operadores selecionados. Cada operador segue sua regra; avalia entradas continuamente, mas não abre posições sem sinal e risco aprovado.
- Stops, alvos e tempo máximo gerenciam as saídas. Não é necessário manter uma aba aberta. Computador, disco G, internet e supervisor precisam permanecer disponíveis.
- Três perdas líquidas consecutivas retiram o operador conforme regra existente. Posições abertas seguem gerenciadas. Pilotos têm cooldown de 30 minutos e gerações experimentais com parâmetros limitados; isso não prova melhoria. Orçamento diário pode suspender novas entradas.

## Feedback e limites reais

- Auditoria automática a cada 15 minutos: resultado líquido por agente/estratégia, taxas, bloqueios de entrada, reconciliação e 10 mil reamostragens em blocos. Artefato local: work/reviews/continuous-strategy-evidence.json.
- O teste técnico de compra/venda é excluído da avaliação de estratégia e não mascara a ausência de entradas estratégicas.
- Essa auditoria é análise estatística, não treinamento de LLM, aprendizado por reforço ou geração autônoma de estratégias melhores. Não muda parâmetros nem promove candidatas.
- A rotação existente do demo aplica variantes experimentais. Um pipeline que inventa, treina, valida em períodos novos e aplica estratégias melhores ainda não está concluído. Não declarar esse recurso funcionando.
- Antes de promover uma candidata como melhoria, exigir avaliação temporal separada, custos estressados, baseline, limites de risco e registro de tentativas. Perdas, isoladamente, não demonstram a causa do erro.

Operação 24h significa disponibilidade para avaliar e gerenciar posições. Não garante compra/venda toda hora nem disponibilidade sem falhas. O monitor deve mostrar lacunas e vetos, nunca fabricar negócios.
