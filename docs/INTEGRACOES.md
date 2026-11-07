# Integrações para Codex / Claude Code / Hermes

## CLIs e agentes de código
- **Codex CLI** e **Claude Code** leem `AGENTS.md` (Claude também `CLAUDE.md`, que aponta para ele).
- Conecte o mesmo repositório GitHub (sincronizado com o Lovable) — tudo que a IA fizer aparece aqui.
- Ao terminar: handoff em `docs/ai/handoffs/` (ver `docs/ai/README.md`).

## MCPs úteis (para os agentes do seu backend ou para a IA de código)
| MCP | Para quê |
|---|---|
| tradingview-mcp (atilaahmettaner) | screeners e análise técnica multi-tempo |
| GitHub MCP | ler issues/PRs/código sem copiar arquivos inteiros |
| Context7 / docs MCP | documentação atualizada sob demanda (menos tokens que colar docs) |
| Brave/Exa/Firecrawl | pesquisa web do sub-agente Pesquisador |
| CoinGecko MCP | dados de mercado |

## Economia de tokens
1. Banco de contexto curto (`docs/ai/CONTEXT.md`) em vez de reler o projeto.
2. Regras em funções puras com teste: a IA roda `bunx vitest run` em vez de abrir o app.
3. Handoffs curtos: a próxima IA lê 3 resumos, não o histórico do chat.
4. Use modelos rápidos para busca/edição simples; o modelo forte só para decisões.

## Repositórios de referência (fontes primárias revisadas em 07/11/2026)
Referências, não motores conectados nem ranking de rentabilidade. Estrelas não medem resultado.

| Repositório | Licença a revisar na versão adotada | Uso |
|---|---|---|
| [Freqtrade](https://github.com/freqtrade/freqtrade) | GPL-3.0 | cripto, backtest, otimização, dry-run |
| [TradingAgents](https://github.com/TauricResearch/TradingAgents) | Apache-2.0 | agentes de notícias, fundamentos e técnica |
| [Qlib](https://github.com/microsoft/qlib) | MIT | fatores, aprendizado de máquina e pesquisa quant |
| [FinRL](https://github.com/AI4Finance-Foundation/FinRL) | MIT | pesquisa de aprendizado por reforço |
| [vectorbt](https://github.com/polakowo/vectorbt) | Apache-2.0 + Commons Clause; revisar uso comercial | backtests vetorizados |
| [QuantDinger](https://github.com/OpenByteInc/QuantDinger) | Apache-2.0 | fluxo de agentes e paper trading |
| [Vibe-Trading](https://github.com/HKUDS/Vibe-Trading) | MIT + aviso de atribuição | pesquisa e integrações |

Código disponível não significa dados e modelos gratuitos. Nenhum serviço pago foi ativado.

### Conexão futura com o motor próprio
Priorizar backtest/dry-run com Freqtrade ou vectorbt após revisar licença, dependências e segurança. Validar walk-forward fora da amostra com custos e benchmark simples, separando treino, validação e teste no tempo. Agentes de notícias devem devolver URL, publicação, ingestão e trecho usado, mantendo opinião separada de notícia. Conteúdo externo nunca controla ordens.

O seletor do escritório escolhe uma referência; não executa seu código. Pedidos explícitos usam POST /tasks quando conectado; sem backend, são demonstrações. Compare agentes por operações fechadas verificáveis, período, amostra, acerto, P&L líquido e drawdown. Não há evidência conectada para afirmar qual IA dá melhores entradas.

## Estratégias além do Monte Carlo
Monte Carlo **não é estratégia**: ele testa a robustez de uma estratégia embaralhando/reamostrando resultados. Use junto com:
- **Walk-forward**: otimiza num período, valida no seguinte (evita superajuste).
- **Seguidor de tendência** (médias, rompimento Donchian) — já no app.
- **Reversão à média** (RSI, Bollinger) — RSI já no app.
- **Grid/DCA**, **arbitragem/funding** e **market making** (ver OctoBot/hftbacktest).
- Avalie sempre: taxa, slippage, maior queda, Sharpe, nº de operações. Resultado passado não garante futuro.

### Monte Carlo deste painel
Executa **10.000 caminhos de preço** em lotes; desenha apenas uma amostra e resume todos os finais. GBM usa média de log-retornos por candle e volatilidade populacional histórica; bootstrap reamostra log-retornos independentemente. Não são consultas de IA, não incluem notícias nem custos de execução e não garantem representar crises ou mudanças de regime. O backtest separado aplica os custos configurados. Walk-forward e bootstrap de resultados de estratégias ficam para o motor próprio; não estão implementados neste painel.
