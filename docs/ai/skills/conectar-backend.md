# Skill: conectar o motor real (agentes/Monte Carlo/execução)
1. Defina `VITE_AGENTS_WS_URL` e `VITE_AGENTS_API_URL`.
2. Envie mensagens no contrato de `docs/ai/CONTEXT.md`; operações reais com `simulated: false`.
3. Toda ordem passa por `checkOrder` antes do `POST /orders`. Proteja `/orders` com autenticação no backend.
