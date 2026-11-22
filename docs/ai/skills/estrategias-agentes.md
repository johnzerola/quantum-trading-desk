# Skill: estratégias manuais/IA por agente
1. Defina e valide parâmetros em `src/lib/strategies.ts`; stop, meta, tempo e valor fazem parte da estratégia.
2. Reutilize `createStrategyEvaluator` no executor e no histórico. Não duplique sinais nem use candle aberto.
3. Persista biblioteca e vínculos por `use-strategies.ts`; aplicar uma estratégia nunca liga automação.
4. IA entra somente por `strategy-generation.functions.ts`, sob demanda, com contexto real e schema estrito. Salvar/aplicar é ação humana.
5. Histórico diário executa sinais na abertura seguinte; stops/metas usam custos e prioridade conservadora para stop. Não misture resultados com a Carteira.
6. Teste LONG/SHORT, limites, tempo, isolamento temporal e saldos independentes antes do navegador.
