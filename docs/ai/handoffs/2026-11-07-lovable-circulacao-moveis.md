---
agent: lovable
date: 2026-11-07
title: Circulação sem atravessar móveis
status: done
---
- office-layout.ts centraliza footprints de mesas, cadeiras, bancos, plantas, estantes e café. Estantes próximas às portas foram reposicionadas para liberar circulação; cadeira direita de reunião movida para fora da mesa.
- office-navigation.ts valida segmentos contínuos, preserva destino exato e encurta A* apenas com visibilidade livre; passos também verificam obstáculos. Bloqueios por outros personagens tentam um desvio após 1,2s.
- OfficeScene.tsx exige chegada real antes de sentar, levanta completamente antes de planejar o novo trajeto, mantém reserva da cadeira até terminar a saída e respeita movimento manual.
- 112 testes passaram, incluindo todos os pares de assentos e bloqueios de móveis; build OK. Navegador 1158×808 e 390×844 renderizou sem erros. Executor levantou e foi ao descanso sem colisões em amostras de 300ms; zero POST de ordens; gráfico permaneceu ao vivo.
- A posição sentada dentro do footprint da própria cadeira é intencional. Fluidez em GPU/dispositivo real não foi medida; verificar no preview com Autônomo ou selecionar Executor → Descanso.