---
agent: lovable
date: 2026-11-07
title: Regra de passagem entre agentes
status: done
---
- office-navigation.ts: yieldPoint (desvio lateral livre de móveis/corpos, fora das portas) e shouldYield (prioridade por id: só um do par cede).
- OfficeScene.tsx: bloqueado >0,8s tenta rota alternativa; persistindo, o de menor prioridade dá passo lateral e replaneja; após 3s qualquer um cede.
- 16 testes de navegação passaram. Fluidez real no navegador não medida.
