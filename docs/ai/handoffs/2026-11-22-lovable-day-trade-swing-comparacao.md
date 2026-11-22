# Day trade/swing virtual e comparação por agente

## Entregue
- O executor local continua usando candles reais fechados da Binance e a estratégia vinculada a cada agente para entradas e saídas virtuais, com stop, meta, tempo, taxas, slippage e limites de risco.
- A explicação em Estratégias deixa explícito o ciclo: oportunidade no gráfico, entrada em USDT fictícios e saída por regra; exemplo 100 → 120 antes dos custos.
- Banco validado com entrada coletiva dos sete agentes, posição individual, fechamento, nova compra, saldo e histórico. Tudo SIMULADO; nenhuma ordem real.
- Motor Docker virtual-only permanece em `runner/`, com estado persistente e automação 24h somente após o usuário implantar/configurar sua VPS.
- Lote de IA por livro/agente e comparação continuam disponíveis; gerar/aplicar não liga automação.

## Correções
- `buildComparisonPairs` centraliza a seleção de pares. O modo vinculado agora conta 7 pares, não o cruzamento 7 × 7, e não é mais bloqueado pelo limite de 30 combinações.
- Resultados que arredondam para zero aparecem neutros, sem `−0,00`.

## Verificação
- `bunx vitest run`: 25 arquivos, 178 testes passaram.
- `oj typecheck -b --noEmit`: passou.
- Playwright `/comparacao`: 7 agentes × sua tática, seis meses de candles diários reais, 7 linhas, gráfico e ranking; zero POSTs e zero erros.
- Playwright `/banco`: 7 entradas abertas, 0 falhas; fechamento e recompra concluídos; celular 390 px sem overflow; zero POSTs e zero erros.
- Teste concreto: 100 USDT a preço 100, venda a 120 = +20 USDT sem custos; com custos padrão, líquido entre 19 e 20 USDT.

## Limites
- Não há promessa de lucro. Comparação histórica e acerto passado não garantem desempenho futuro.
- A VPS não foi implantada nesta rodada; o código e o guia estão prontos, mas o motor 24h só roda continuamente depois que o usuário subir o Docker e configurar `VITE_AGENTS_API_URL`.
- Operações continuam exclusivamente virtuais, mesmo usando preços reais.
