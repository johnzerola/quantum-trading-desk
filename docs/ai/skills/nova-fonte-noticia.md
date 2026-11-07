# Skill: adicionar fonte de notícias
1. Teste o RSS com `curl -I` (precisa responder 200, sem chave).
2. Adicione em `FEEDS` de `src/lib/news.functions.ts` com `lang` e `category`.
3. Não simule notícias; fonte que falhar aparece como indisponível.
