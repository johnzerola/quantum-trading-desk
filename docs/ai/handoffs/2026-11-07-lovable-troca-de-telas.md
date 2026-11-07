---
agent: lovable
date: 2026-11-07
title: Troca de telas sem esperas nem conteúdo sumindo
status: done
---
- Manchetes do topo e Notícias usam o mesmo cache (`src/lib/news-query.ts`): uma busca só.
- Comunidade ao vivo guarda os posts ao trocar de tela (não volta para "Carregando").
- Candles ficam 60s em cache (`fetchKlines`); o gráfico redesenha na hora e o stream ao vivo continua.
- Medido: Mercado/Notícias/Carteira aparecem em 0,1–0,5s ao alternar.
