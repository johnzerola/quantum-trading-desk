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

## Repositórios de referência (consultados no GitHub em 07/11/2026)
| Repositório | ⭐ | Uso |
|---|---|---|
| freqtrade/freqtrade | 56k | bot cripto, backtest, hyperopt |
| microsoft/qlib | 50k | pesquisa quant com IA |
| HKUDS/Vibe-Trading | 38k | agente pessoal de trade |
| Fincept-Corporation/FinceptTerminal | 34k | terminal de análise |
| OpenByteInc/QuantDinger | 14k | "Agentic Trading OS" com MCP, paper/live, risco |
| AI4Finance-Foundation/FinRL | 17k | aprendizado por reforço |
| paperswithbacktest/awesome-systematic-trading | 15k | lista de estratégias e bibliotecas |
| polakowo/vectorbt | 10k | milhares de backtests vetorizados (ótimo com Monte Carlo) |
| kernc/backtesting.py | 9k | backtest simples em Python |
| jesse-ai/jesse | 9k | bot cripto com pesquisa/backtest |
| Drakkar-Software/OctoBot | 7k | grid, DCA, sinais TradingView |
| nkaz001/hftbacktest | 5k | alta frequência / market making |

## Estratégias além do Monte Carlo
Monte Carlo **não é estratégia**: ele testa a robustez de uma estratégia embaralhando/reamostrando resultados. Use junto com:
- **Walk-forward**: otimiza num período, valida no seguinte (evita superajuste).
- **Seguidor de tendência** (médias, rompimento Donchian) — já no app.
- **Reversão à média** (RSI, Bollinger) — RSI já no app.
- **Grid/DCA**, **arbitragem/funding** e **market making** (ver OctoBot/hftbacktest).
- Avalie sempre: taxa, slippage, maior queda, Sharpe, nº de operações. Resultado passado não garante futuro.
