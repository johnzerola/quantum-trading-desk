---
agent: lovable
date: 2026-11-07
title: Verificação das faixas e seleção compartilhada
status: done
---
- Navegador real 1158x808 e celular 390x844: faixas animam, recolhem a zero altura ao rolar, manchetes recolhem após 20s e reabrem manualmente. Sem overflow ou pageerrors.
- Corrigido TopBar: botão quando rolado agora indica Mostrar manchetes e abre, em vez de alternar para fechado ao retornar ao topo; respeita movimento reduzido.
- Corrigido Tapes: removido gap entre metades da fita de preços; largura total 6164,34px = duas metades de 3082,17px, alinhando loop em -50%. Cópia de links das manchetes agora inert para evitar foco em duplicatas.
- SOL escolhido no escritório apareceu em Mercado; ETH escolhido em Mercado apareceu no Monte Carlo; BNB escolhido no Monte Carlo voltou ao escritório e persistiu após reload/hidratação. Sem alteração de dados de operações.
- Um único socket miniTicker durante navegação e frames reais continuaram chegando com faixas ocultas (6 no intervalo observado). Zero POST de ordens; quatro testes de ativo/rotas passaram; build OK.
- Nenhuma conexão com motor externo foi necessária; apenas seleção e controles visuais modificados.