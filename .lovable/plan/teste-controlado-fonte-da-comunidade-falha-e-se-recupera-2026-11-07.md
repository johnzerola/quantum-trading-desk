# Teste controlado: fonte da comunidade falha e se recupera

## Objetivo
Provar, com dados de teste controlados, que:
1. Quando uma fonte falha, os últimos posts dela continuam na tela marcados como "Desatualizado" com o horário.
2. O aviso só some quando chegam dados novos dessa fonte (não apenas porque a conexão voltou).
3. As outras fontes continuam atualizando normalmente durante a falha.
4. Nenhum dado de teste aparece no feed real.

## O que será feito
1. **Teste automático da regra (no projeto):** ampliar o teste existente do cache da comunidade com um cenário em sequência:
   - rodada 1: fontes A e B com posts → ambas "ok";
   - rodada 2: A falha, B traz posts novos → A desatualizada com horário da rodada 1, B atualizada;
   - rodada 3: A responde "ok" mas sem posts novos (vazia) → definir comportamento: aviso só some se vierem posts;
   - rodada 4: A traz posts novos → aviso some e horário atualiza.
2. **Pequeno ajuste na regra:** hoje uma resposta "ok" vazia limpa o aviso. Passa a limpar só quando chegarem posts, mantendo os antigos marcados como desatualizados até lá.
3. **Teste no navegador com dados falsos isolados:** um script de teste (fora do projeto, em pasta temporária) intercepta só a chamada da comunidade e responde com dados fictícios em 4 rodadas, clicando em "Atualizar comunidade" entre elas. Verifica pelos textos e marcações na tela e tira capturas de cada etapa.
4. **Garantia de isolamento:** os dados falsos existem só dentro do script de teste temporário e do arquivo de teste; o app não ganha nenhum modo de teste, botão ou dado fictício. Após o teste, abrir a página sem interceptação e confirmar que nenhum post fictício aparece.

## Detalhes técnicos
- Regra em `mergeSources` (src/lib/social-cache.ts): `ok && posts.length > 0` → atualiza e limpa `stale`; `ok` sem posts → mantém posts antigos, `stale` se havia posts.
- Testes em src/test/social-cache.test.ts (vitest), um caso por rodada.
- Playwright: `page.route` filtrando a requisição do server function de `getSocialPosts` e devolvendo o payload serializado nas 4 rodadas; asserts em `[data-stale]` e no texto "Status da comunidade". Fixtures com autores/links claramente fictícios (ex.: `@teste-fixture`, `https://example.invalid/...`).
- Notícias reais e demais fontes não são interceptadas.
