# Skill: conectar o motor real (agentes/Monte Carlo/execução)
1. Defina `VITE_AGENTS_WS_URL` e `VITE_AGENTS_API_URL`.
2. Envie mensagens no contrato de `docs/ai/CONTEXT.md`; operações reais com `simulated: false`.
3. Toda ordem passa por `checkOrder` antes do `POST /orders`. Proteja `/orders` com autenticação no backend.

## Motor virtual 24 horas (Docker)
- `runner/paper-server.ts` reutiliza estratégias, preços e risco; somente virtual, sem chaves ou rotas de corretora.
- `GET /health` retorna automação, último ciclo e erro. `POST /paper/automation {enabled,symbol?}` liga todos sem posição; pausar mantém stops/saídas.
- `POST /paper/sync` aceita `operations`, `strategies`, `assignments`, `limits`, `symbol`; upsert por ID atualiza também saídas já conhecidas.
- Estado JSON fica em volume Docker. Sincronize antes de ligar; saldos da aba e da VPS são ambientes separados. Proteja o serviço com HTTPS/proxy/firewall.
