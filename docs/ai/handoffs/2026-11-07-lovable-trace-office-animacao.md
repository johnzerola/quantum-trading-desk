---
agent: lovable
date: 2026-11-07
title: Base de navegação e interações Trace Office
status: partial
---
- Referência enviada é somente referência visual; não foi embutida como cenário ou imagem do app. Mantidos controles, agentes, integrações, charts e modos de qualidade.
- office-navigation.ts: A* por pathfinding sobre grade com obstáculos do cenário; destinos inválidos ajustados para livres, portas abertas antes de avançar, redução de velocidade e yield entre personagens. office-animation.ts: transições visuais puras, sentar/levantar, leitura/digitação/mouse/reunião/descanso/interação básica.
- office-state.ts: aproximação/assento/saída e ocupação exclusiva para 12 cadeiras, overflow sem compartilhamento; P&L líquido das operações registradas, alinhado à carteira. Cena usa telas canvas com tarefa recebida e origem DEMO/BACKEND, café com copo e indicadores transitórios de 3s em fila.
- Ambiente: piso com textura, plantas, luminárias, placas 3D, máquina de bebidas. Geometria estática agrupada: 279 chamadas antes, 97 em Equilibrado e 95 no Econômico depois (6.078/3.254 triângulos), sem sombras extras. window.__office.state/render em dev.
- 98 testes passaram; harness 3D mostrou cena e movimento em desktop e celular, zero pageerrors. Fluxo adicional: executor chegou ao assento READING, pausa congelou estado, mover manual e modo Econômico funcionaram; zero POST /orders. Build OK.
- Parcial: GLBs CC0 não disponíveis pelos acessos tentados (Kenney 403, poly.pizza challenge), mantidos personagens procedurais provisórios; não é reconstrução integral da imagem. Animações avançadas de expressões e sequência completa de máquinas são básicas, não clips de captura/rig. FPS/fluidez no hardware real não verificáveis aqui; testar preview com Autônomo e alternar Econômico/Equilibrado.