# Skill: análise cripto com IA, RAG e saldo virtual
1. Execute somente após clique do usuário; nunca em loop, agendamento ou carregamento de página.
2. Use candles fechados de `market.ts`, 10.000 caminhos bootstrap de `montecarlo.ts` e candidatas de `strategy-lab.ts`.
3. Recupere manchetes por `newsQuery`; preserve título, URL, fonte e horário. Falha de notícias deve ser explícita e não impede a análise técnica.
4. Monte `AnalysisContext` em `analysis.ts`; não envie candles brutos nem credenciais ao modelo.
5. Chame apenas `analyzeCrypto` (`analysis.functions.ts`) pelo AI Gateway. Valide a resposta com `AiAnalysisSchema`; formato inválido não gera sinal.
6. IA não executa nem liga automação. Entrada/saída exige clique e passa por `bot.enterFor`/`closeOperation`, preço Binance fresco e `checkOrder`.
7. Rotule tudo como SIMULADO. Sem posição, saída da IA deve ser WAIT. Não prometa lucro nem transforme confiança do modelo em probabilidade medida.
