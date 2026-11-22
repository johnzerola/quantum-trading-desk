---
agent: lovable
date: 2026-11-22
title: Controles por agente, análise IA e validação de estratégias
status: done
---
- AgentTradeControls adiciona LONG/SHORT, saída, ativo, notional, stop, meta, tempo máximo e automação por agente. use-paper-bot mantém configurações e posições independentes; stops/metas de posições manuais continuam monitorados enquanto o app estiver aberto. Automação nunca retoma após reload e nunca envia ordens reais.
- Mercado tem análise sob demanda via AI Gateway openai/gpt-6.1-sol/Responses. O contexto usa somente candles fechados Binance, RSI/SMA/ATR/volume, 10.000 caminhos Monte Carlo bootstrap, três melhores candidatas holdout e até seis manchetes reais com links/fonte/horário. Saída estruturada tem limites Zod; saída sem posição e formatos inválidos são descartados. A IA não opera nem liga automação; aplicar sinal exige clique e segue preço/risco/custos virtuais.
- A resposta real com nove evidências revelou divergência entre o JSON schema e o limite Zod de oito. Contrato alinhado para até 12 evidências e cinco notas, com limites também no schema; nova regressão cobre 9/13 evidências. Leitura usa output.message.content, sem depender de output_text.
- Laboratório testa 20 candidatas SMA/RSI/rompimento: parâmetros escolhidos nos primeiros 70%, validação nos últimos 30%, taxas e slippage da Carteira. Elegibilidade para paper exige ao menos três saídas, retorno holdout positivo e drawdown até 20%; não adota estratégia automaticamente nem promete lucro.
- Histórico de meses/anos aceita SMA, RSI e rompimento com candles diários reais Binance. Decisão usa candle fechado e execução na abertura seguinte; isolado da Carteira/placar.
- Skills/RAG/contexto atualizados em docs/ai; catálogo mantém Freqtrade, TradingAgents, Qlib, FinRL, vectorbt e outras referências sem alegar ranking de rentabilidade.
- Verificação: 155 testes em 20 arquivos passaram. Navegador abriu/fechou agente com 25 USDT, stop 0,8% e meta 1,2%; IA respondeu WAIT com indicadores, riscos e evidências; laboratório retornou três candidatas; seis meses reais de RSI resultaram em 149 dias, uma operação, saldo 9.839,97 USDT (−1,60%), dado histórico e não projeção.
- Celular 390px: LONG do Orquestrador e SHORT do Executor coexistiram e foram fechados, sem overflow/erros e com zero POST /orders. Nenhum teste usou ordens reais.
- Limites: análise usa RAG dos dados atuais da aplicação, não busca web nativa nem banco vetorial; notícias podem estar atrasadas/indisponíveis. Resultados históricos e sinais não garantem desempenho. Automação e configs não persistem após recarregar. Cloud/banco continuam desativados.
