# Contexto fundamentado (RAG) da análise cripto

A análise é sob demanda e não possui memória de mercado inventada nem chamada automática de LLM.

## Recuperação
- **Mercado:** candles Binance fechados; o candle em formação é removido.
- **Risco:** 10.000 caminhos bootstrap de retornos históricos; probabilidades e VaR são cenários, não previsão.
- **Estratégias:** grade fixa de 20 candidatas; seleção por treino e relatório separado em holdout com taxas e slippage.
- **Notícias:** cache de `newsQuery`, priorizando o ativo por tags existentes e depois recência. URLs e horários originais permanecem visíveis. Não há feed do X nem artigos fabricados.
- **Posição:** somente a posição virtual do agente escolhido, com P&L calculado pelas regras compartilhadas.

## Geração e segurança
`analysis.functions.ts` envia apenas o contexto compacto ao AI Gateway e exige JSON estrito. `AiAnalysisSchema` limita direção, stop, meta, textos e confiança. A resposta não executa operações, não liga automação e não altera limites globais.

Não há banco vetorial nesta fase. RAG significa recuperação dessas fontes atuais antes da geração; não afirmar que existe pesquisa web autônoma ou embeddings. Para evoluir, adicionar fontes versionadas e citáveis, horário de recuperação e avaliação de respostas antes de qualquer banco vetorial.

## Falhas
Sem notícias, a interface avisa e a IA recebe só mercado/validação. Sem candles suficientes ou resposta inválida, nenhum sinal é apresentado. Falhas do Gateway não disparam repetição em loop.
