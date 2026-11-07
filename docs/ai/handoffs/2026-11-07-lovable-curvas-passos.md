---
agent: lovable
date: 2026-11-07
title: Curvas e passos suaves com colisão preservada
status: done
---
- office-navigation.ts arredonda cantos com pontos quadráticos, validando todos os segmentos contra os mesmos obstáculos; mantém o canto original se não houver espaço e preserva destino exato.
- office-animation.ts limita velocidade angular e aceleração/frenagem. OfficeScene.tsx mantém clearSegment e canAdvance por passo, usa distância restante para não frear em cada amostra da curva e expõe heading/speed no diagnóstico dev.
- office-character.ts mistura caminhada/repouso gradualmente e ajusta ritmo do clip à velocidade; nenhuma mudança em ordens, preços ou dados dos agentes.
- 38 testes relacionados passaram, inclusive todos os pares de assentos, arredondamento bloqueado por móvel, limites de giro e aceleração. Build OK.
- Navegador 1158×808 e 390×844: 430 amostras de deslocamento sem posição fora do espaço caminhável, sem erros de página e zero POST de ordens; gráfico permaneceu ao vivo. Capturas em /tmp/browser/smooth-walking/.
- Curvas em passagens estreitas permanecem angulares quando arredondar violaria a colisão. Fluidez em GPU real não medida; autonomia aleatória varia destinos entre execuções.