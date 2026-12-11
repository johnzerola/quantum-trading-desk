# Risco 4h, diversidade e pesquisa comparativa — 11/12/2026

## Aplicado no executor

As duas vagas QuantLab passam a preferir famílias e moedas diferentes entre sinais elegíveis. Os três papéis piloto permanecem tendência long, tendência short e rompimento. Isso diversifica as cinco vagas por regras, mas não garante baixa correlação entre posições BTC/ETH. Posições existentes são preservadas; ninguém entra só para preencher vaga. Regime lateral/tendência continua no veto técnico: candidatos vetados não ganham prioridade por diversidade.

A adaptação swing preserva stop original de até 10% e alvo até 20%, reduzindo notional para estimar no máximo US$0,20 de perda, incluindo custos modelados. Exemplo: stop de 8% implica cerca de US$2,41 fictícios, não US$20. Não há garantia contra gaps. O caminho exige validação explícita recente; sinais originais continuam com limites anteriores até qualificação. Não truncar stop silenciosamente.

## Validação executada

Script runner/regime_research.py compara Bollinger, Donchian, EMA pullback e RSI/MACD em BTC/ETH, 4h, usando dados públicos fechados. Replay usa sinal anterior, próximo open e stop adverso primeiro inclusive na entrada; risco/notional e taxas compartilhados por fórmula. Treino inicial serve de warm-up; validação e final são cronológicos com embargo de 30 velas, e custos 1x/2x/3x. Prefixo de sinais é comparado para causalidade.

Esta comparação é diagnóstico de hipóteses fixas. Repetir o mesmo período não cria evidência independente. Não replica todos os vetos de contexto do executor e não basta para promoção. O relatório fixa promotionAllowed:false e a ponte não autoriza adaptação com esse relatório.

Resultado inicial: zero aprovadas, todas com amostra insuficiente e/ou perdas. EMA pullback BTC teve 16 trades finais e aproximadamente +US$1,30 / +US$1,02 / +US$0,81 em custos 1x/2x/3x, ainda insuficiente. RSI/MACD BTC e ETH negativos. Não transformar esses números em retorno da carteira principal.

## Pesquisa quântica executada

Simulador ideal de vetor de estado, três qubits, QAOA p=1 e busca limitada de parâmetros. Objetivo histórico de alocação com risco e restrição de quantidade, usando somente métricas de validação. Baseline clássico enumera as oito possibilidades exatamente.

No teste, o estado mais provável do QAOA coincidiu com o ótimo clássico, mas a expectativa foi inferior; busca quântica simulada levou cerca de 0,027s contra 0,00003s da seleção clássica (tempos locais, não benchmark universal). Não houve vantagem demonstrada. hardwareQuantum:false, executionAuthority:false. Essa simulação clássica não prevê preços nem utiliza computador quântico remoto.

## Operação e evidências

- GET /research/regime-upgrade expõe resultados; proxy frontend /trade-api/research/regime-upgrade.
- Atualização a cada seis horas pelo job de aprendizado de 15min; arquivos completos mantidos em data/regime-research/.
- Métricas, custos e hashes no arquivo work/public-feed/regime-research.json. Sem fills históricos na carteira.
- Testes cobrem risco, diversidade, rejeição de validação antiga, causalidade RSI/MACD, custos e baseline quântico. Não instalar outro bot ou modificar credenciais.

Próxima aprovação exige dados novos, amostra suficiente, filtros equivalentes ao executor e comparação com estratégia atual. Nenhuma nova estratégia quântica ou RSI/MACD foi liberada para operar pela presente pesquisa.
