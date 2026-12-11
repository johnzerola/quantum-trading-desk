# Agentes pouco ativos e melhorias qualificadas

Há três motivos principais para pouca atividade: vetos técnicos/sinal, limites swing incompatíveis com distância ATR atual e aposentadoria após perdas. A seleção não é uma fila que deve produzir um trade por hora. O sistema avalia BTC/ETH continuamente; não remove ADX, volume, risco, custo ou orçamento diário para preencher posições.

## Pesquisa de alternativas

O job de aprendizado passa a executar quantlab_challengers.py a cada 30 minutos: duas variantes limitadas por família, seis famílias em BTC/ETH. A seleção usa desenvolvimento antigo; congela parâmetros e instante de início prospectivo em SQLite. Não troca para o vencedor a cada consulta.

O replay usa preço de abertura seguinte ao sinal fechado, stop adverso primeiro, incluindo entrada, hold máximo correspondente ao demo e os mesmos vetos de contexto 4h (EMA, ADX, ATR, RSI, volume) em seus timestamps causais. Custos, alvo mínimo e limites originais de stop/alvo são aplicados; posição reduzida para estimar perda por stop até US$0,20. Não amplia risco para viabilizar hipótese.

Para qualificar: pelo menos 30 trades na validação e no período novo, resultado líquido positivo, custo dobrado positivo, superar a regra anterior com risco equivalente e limite bootstrap inferior positivo corrigido pelo número de candidatas. Testes usam amostra crescente: isso não representa vários estudos independentes. Fills OHLC não modelam fila, funding ou impacto e não garantem retorno.

Só parâmetros da whitelist podem chegar à ponte. Relatório precisa ser recente; modelo expira. O core mantém todas as verificações, cinco operadores, uma posição por agente, orçamento diário e gates. Notional da candidata reduzido como no teste. Retirados continuam retirados; não apaga perdas. Cada versão aparece com strategyId próprio para medir seu resultado sem misturar com a antiga.

Posições antigas preservam a regra original de sinal de saída. Uma posição de versão qualificada não passa a usar outra versão; quando sua versão não estiver disponível, stop/alvo/tempo originais continuam gerenciados. Nenhuma alteração de modelo redefine seus preços/quantidade ou reabre uma posição.

## Resultado inicial

12 hipóteses congeladas após comparar 24 variantes. Zero qualificadas. Algumas variantes Donchian/EMA continuam negativas; variantes de reversão têm amostra mínima ou zero. A validação honesta ainda não sustenta uma melhoria operacional, portanto nenhuma versão nova foi aplicada.

Os três pilotos permanecem no aprendiz já existente com validação cronológica e janela final nova. Melhorar a busca não garante maior rentabilidade, nem entrada por hora.

Evidências: GET /research/challengers (proxy /trade-api/research/challengers), work/public-feed/quantlab-challengers.json e data/quantlab-challengers.sqlite. Dados/relatórios financeiros ficam fora do Git. Funções de qualificação e aplicação têm testes; nenhuma compra técnica foi usada para inflar atividade.
