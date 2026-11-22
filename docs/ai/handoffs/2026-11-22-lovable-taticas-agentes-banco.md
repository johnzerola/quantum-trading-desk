# Táticas por agente, evolução e tela Banco
- `agent-playbooks.ts`: 7 estratégias distintas (Elder, Connors, Chan, Murphy, Turtle, Schwager) mescladas na biblioteca e vinculadas a quem estava no padrão.
- `strategy-evolution.ts`: ≥5 ops recentes, líquido negativo e <40% acerto → troca para melhor estratégia comprovada ou não testada (no executor virtual).
- `trading-knowledge.ts`: RAG local de livros (resumos próprios) injetado no prompt da IA; skill `docs/ai/skills/conhecimento-trading.md`.
- `/banco`: GET /account, GET /orders, POST /paper/sync no backend do usuário (VITE_AGENTS_API_URL); nunca envia ordens a corretoras.
- "Ligar todos (virtual)" em /estrategias. 174 testes passaram.
