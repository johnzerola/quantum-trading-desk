# Evolução em equipe + RAG
- `strategy-evolution.ts`: `evolveTeam`/`refineStrategy` — agente ruim adota a melhor estratégia comprovada da equipe ou gera geração refinada (`-gN`). Usado pelo runner e por `use-paper-bot.ts`.
- `knowledge-rag.ts`: corpus livros+cripto, lições das operações fechadas, busca BM25.
- Runner: `GET /evolution`, `GET /knowledge?q=`, `POST /knowledge`; notas e eventos persistidos no volume; ciclo imediato após `/paper/sync`.
- Página `/conhecimento`. Testes: `src/test/knowledge-evolution.test.ts`.
