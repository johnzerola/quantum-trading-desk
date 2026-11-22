---
agent: lovable
date: 2026-11-21
title: Executor virtual e redução de trabalho da interface
status: done
---
- Novo executor opcional na Carteira: sinal de médias 5/20 dos últimos 20 candles fechados de 1m; LONG/SHORT virtual, uma posição do bot, meta/stop líquidos e tempo máximo. Estratégia por regras, não IA autoadaptativa e sem promessa de ganho.
- Entradas e fechamentos usam cotação Binance nova, taxa/slippage existentes, trava, saldo e perda diária; falhas não inventam fills. Pausa mantém posições para fechamento manual; recarregar desativa automação. Nenhum POST /orders.
- Preços compartilhados agrupados de 4 para 1 atualização/s, reconexão limpa; placar agrupa em tempo linear, Carteira memoriza cálculos e renderiza histórico em lotes de 20. Demonstrações a cada 10s, suspensas com aba oculta, sem acertos/perdas inventados.
- Testes: suíte de 134 testes passou antes dos dois testes adicionais; após proteção de limites inválidos, 40 testes financeiros passaram. Build OK.
- Navegador: LONG abriu/fechou com Binance real, 503 manteve posição; SHORT teve fechamento automático por stop. Nova verificação confirmou sinal natural BTC SHORT → entrada virtual → stop automático. Zero ordens reais/erros, celular 390px sem overflow, persistência e kill switch conferidos.
- Limitação: executor roda somente com app aberto; navegador/aba pode suspender timers. Motor de IA real e execução contínua com corretora dependem do backend do usuário. Sem Cloud, login, serviços pagos ou aprendizado automático fabricado.