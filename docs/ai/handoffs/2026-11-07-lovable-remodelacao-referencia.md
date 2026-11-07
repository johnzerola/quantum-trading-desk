---
agent: lovable
date: 2026-11-07
title: Escritório remodelado a partir da referência isométrica
status: done
---
- Novo `office-layout.ts`: trading superior-esquerdo, desenvolvimento superior-centro, decisão superior-direito, pesquisa, risco, quant, qualidade, recepção e lounge/café. Compartilha coordenadas com obstáculos e assentos.
- `office-environment.ts`: paredes claras, divisórias de vidro, estações de três monitores, cadeiras, livros, plantas, jardim central, sofá amarelo, poltrona coral, café e bebidas; texturas locais de piso, placas e telas.
- `office-character.ts`: GLB Quaternius Male Suit CC0 hospedado pelo fluxo de assets, skeleton clonado por agente, idle/walk e pose de sentar/teclar. Props e animações de combate não usados. CREDITS junto ao ponteiro.
- `OfficeScene.tsx`: preserva carregamento lazy, render limitado, A*, autonomia e controles; agentes iniciam junto à estação atribuída, sem deslocamento visível de teleporte após o primeiro frame.
- Testes: 100 passaram. Navegador 1158×808, 1280×1800 e 390×844: modelo e cena carregaram, assentos exclusivos, pausa, destino manual com levantar, modo econômico, ausência de overflow/erros. 64 frames reais do miniTicker na checagem de controles; zero ordens reais.
- Build final OK. ~59.688 triângulos / 160 chamadas em Equilibrado; limite de FPS/DPR e pausa fora da tela continuam. Modo econômico reduz decoração mas não custo do esqueleto.
- É uma adaptação 3D low-poly interativa, não reprodução fotográfica da imagem; diversidade dos personagens e iluminação cinematográfica não são idênticas. Fluidez/GPU e toque físico não verificáveis no sandbox: conferir no preview em Autônomo, Equilibrado e Econômico.
- Nenhuma mudança em motores, execução, feeds ou contas. Integração real dos agentes e X continuam dependências externas já registradas.