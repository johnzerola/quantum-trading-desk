---
agent: lovable
date: 2026-11-07
title: Cruzamentos seguros e indicadores dos personagens
status: done
---
- office-animation.ts valida separação corporal contínua inclusive nos pequenos snaps. office-navigation.ts escolhe recuo fora do caminho completo do agente prioritário; portas estreitas permitem recuo por A* validado contra móveis e corpos.
- OfficeScene.tsx mantém o agente cedendo até liberar o outro; caminhada bloqueada fica parada. Cenários dev-only em window.__office não enviam eventos nem operações.
- Rótulos separam nome, atividade, posição, ativo/origem e resultado líquido com ▲/▼. Sem posição é neutro; histórico continua Última operação. Ajustado posicionamento dos rótulos no celular.
- 122 testes passaram. Browser 1158×808: oito cruzamentos (três portas e corredor em Manual/Autônomo) chegaram, distância mínima ≥3 unidades e zero colisões com móveis em amostras de 100ms. Mais 15s de autonomia espontânea: distância mínima 3,207 e zero violações de móveis para personagens em pé.
- Browser 1280×1800 e 390×844: LONG lucrativa/SHORT negativa isoladas com SOL real exibiram resultados e origem SIMULADO; fixtures removidas. Stream continuou (92 frames), zero POST /orders, zero erros e sem overflow. Build OK. Testes controlados não comprovam todos os encontros possíveis nem fluidez da GPU do usuário.