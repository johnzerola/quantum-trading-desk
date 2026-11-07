---
agent: lovable
date: 2026-11-07
title: Faixas, ativo compartilhado e 10.000 cenários
status: done
---
- Faixas recolhem ao rolar (48px); manchetes recolhem após 20s e reabrem pelo ícone no topo. Atualizações de dados não reiniciam o movimento e assinaturas ao vivo continuam montadas.
- PrefsProvider compartilha e restaura ativo entre escritório, Mercado e Monte Carlo; qualidade continua abrindo em Equilibrado. 16 ativos disponíveis, gráfico e intervalo selecionáveis após escritório; tarefas explícitas levam contexto sem sobrescrever operações recebidas. OfficeMap usa stream compartilhado, removido polling de 15s.
- Monte Carlo gera 10.000 caminhos em lotes sem esperas artificiais, resume todos e desenha amostra. Corrigido duplo desconto da variância no drift logarítmico; adicionado bootstrap IID e validação. fmt preserva preço de ativos pequenos.
- Pesquisa & agentes seleciona referências de GitHub e pesquisador, solicita estudo ao backend ou demonstração identificada. Mostra resultados fechados por ativo com acerto, líquido e drawdown, separando simulado/não simulado. Catálogo com licenças e limites, sem estrelas ou ranking inventado.
- Testes: 49 testes relacionados passaram e 3 adicionais de ativo/preço passaram. Navegador: SOL persistiu no Mercado/Monte Carlo; GBM e bootstrap concluíram 10.000/10.000 com candles reais Binance, frames ao vivo recebidos, faixas animadas/recolhidas/reabertas, celular 390px sem overflow; zero POST /orders e zero pageerrors.
- Limites: nenhum repositório Python ou modelo externo executado; estudos e resultados de IA reais dependem do backend próprio. Walk-forward fica documentado como integração futura. X continua busca externa, não feed. Sem Cloud ou serviço pago.