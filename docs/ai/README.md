# Banco de contexto para IAs (Codex, Claude Code, Hermes, Lovable)

Este projeto é o **painel visual** do sistema de trade. O motor real (agentes, Monte Carlo, execução) roda no seu backend; qualquer IA que mexer aqui segue este fluxo para não gastar tokens nem criar "duas coisas diferentes".

## Ordem de leitura (economia de tokens)
1. `AGENTS.md` — regras curtas e obrigatórias (≈1k tokens).
2. `docs/ai/CONTEXT.md` — mapa do código: onde fica cada coisa. Leia só a seção da tarefa.
3. `docs/DESIGN-SYSTEM.md` — cores, fontes, componentes. Nunca invente estilo novo.
4. `docs/ai/skills/<tarefa>.md` — receita passo a passo, quando existir.
5. Últimos 3 arquivos de `docs/ai/handoffs/` — o que as outras IAs fizeram por último.

Não leia `src/routeTree.gen.ts`, `node_modules`, `bun.lock` nem arquivos gerados.

## Ao terminar uma tarefa: escreva um handoff
Crie `docs/ai/handoffs/AAAA-MM-DD-<agente>-<assunto>.md`:

```md
---
agent: codex            # codex | claude-code | hermes | lovable | humano
date: 2026-11-07
title: Resumo curto do que foi feito
status: done            # done | partial | blocked
---
- O que mudou (arquivos principais)
- Como testar
- O que ficou pendente / riscos
```

A página **Integração** do app lista esses handoffs automaticamente em linha do tempo.

## Regras de economia
- Peça diffs, não arquivos inteiros. Use `rg` para localizar antes de abrir.
- Regras de negócio ficam em `src/lib/*.ts` puros e testados — mude ali e rode `bunx vitest run`.
- Respostas curtas; nada de reexplicar o projeto: aponte para este banco.
