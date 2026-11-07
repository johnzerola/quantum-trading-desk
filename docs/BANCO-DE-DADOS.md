# Ativar banco de dados e login (opcional)

Hoje tudo funciona sem conta: operações simuladas e limites de risco ficam no navegador.

Para ativar depois:
1. Ative um banco (Lovable Cloud ou outro Postgres) e aplique `docs/database-schema.sql`.
2. Implemente `Store<T>` de `src/lib/persistence.ts` com server functions autenticadas e troque `createStore`.
3. Troque o cache em memória do Reddit (`src/lib/social.functions.ts`) por leitura/escrita na tabela `feed_cache`, mantendo `src/lib/backoff.ts`.
4. Proteja `submitEntry` e o resumo de IA exigindo login antes de chamar o backend.
