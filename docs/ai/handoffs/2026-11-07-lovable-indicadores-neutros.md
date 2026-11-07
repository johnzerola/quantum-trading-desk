---
agent: lovable
date: 2026-11-07
title: Indicadores financeiros sem depender de cores
status: done
---
- Rótulos preservam ▲ Lucro +valor e ▼ Prejuízo -valor; zero tem ● No zero, preço indisponível ◷ e ausência de posição ○ Sem posição para todos os agentes.
- hasPosition em office-state.ts deriva exclusivamente de operação aberta. Histórico encerrado continua visível como Última operação, sem pintar o estado atual como lucro/prejuízo.
- Sem mudanças em preços, execução ou custos. Testes de ausência de posição, operação encerrada e posição sem preço em office-state.test.ts.