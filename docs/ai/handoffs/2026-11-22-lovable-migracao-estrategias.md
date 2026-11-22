# Migração de estratégias + IA para todos os agentes
- `src/lib/strategy-migration.ts`: linhas snake_case, validação de volta e SQL idempotente (manuais + vínculos); testes em `src/test/strategy-migration.test.ts`.
- `docs/database-schema.sql`: tabelas `trading_strategies` e `agent_strategy_assignments` (não aplicadas).
- `/estrategias`: painel "Pronto para o banco real" (copiar/baixar SQL e JSON); gerador IA aceita "Todos os agentes" e leva a `/comparacao`.
- `assignMany` corrige vínculo logo após salvar (estado ainda antigo). Nenhuma automação ou ordem real.
