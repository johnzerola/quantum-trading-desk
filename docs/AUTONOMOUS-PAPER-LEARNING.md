# Aprendizado limitado do demo

Implementação: otimização automática de parâmetros, com regras executáveis fixas. São seis candidatas para cada um de três papéis BTC (tendência long, tendência short, rompimento). Não há geração arbitrária de código ou treinamento de LLM. QuantLab permanece um experimento separado.

O job `QuantumLocal-Paper-Learning` roda a cada 15 minutos e no login. Arquiva velas públicas 1m e contexto 4h fechado em SQLite; usa até 45 dias. Exige pelo menos dez dias contínuos. Coleta inicial de 21 dias; dados e tentativas são mantidos.

Treino cronológico escolhe uma candidata por papel. Há validação separada, embargo de 120 minutos e janela final reservada antes de olhar resultados. A próxima janela final usa apenas observações posteriores à anterior, com intervalo mínimo de um dia. Mínimos: 30 trades de treino, dez de validação e dez finais; resultado positivo na validação/final, superior à estratégia atual; final positivo com custos dobrados; limite inferior bootstrap em blocos positivo, corrigido pelo total acumulado de candidatas testadas. Cada pesquisa executa 10 mil reamostragens. Sem aprovação, nenhuma candidata é aplicada.

O replay usa sinal anterior, próximo open e stop adverso primeiro, inclusive na vela de entrada. São fills hipotéticos OHLC, sem fila, funding ou impacto. Seleção e teste histórico continuam sujeitos a risco de modelo e mudanças de mercado; os limiares não comprovam rentabilidade futura. Não se afirma que o método supera métodos especialistas.

Uma aprovação pode atualizar o papel no demo, respeitando autorização persistida e aguardando posições abertas fecharem. Notional máximo US$20, até cinco posições/operadores, gates e orçamento do runner. Modelo vale sete dias; ao expirar, novas entradas desse papel aguardam revalidação. Três perdas retiram o operador; o mesmo modelo não é reativado pela simples troca de geração. Candidata com três perdas recentes fica em quarentena por sete dias. Há comparação com estratégia atual para impedir substituição só porque uma alternativa foi positiva.

## Histórico e recuperação

- Ledger financeiro transacional SQLite/WAL/FULL, eventos financeiros imutáveis e ajuste agregado preservado.
- `runner-audit.sqlite`: eventos encadeados por SHA256, decisões/minuto, operações, saldo, reinícios e aplicações. Não existe pruning desses eventos.
- Checkpoints horários deixam de ser apagados após sete dias. Snapshots de trabalho continuam rotativos; não são o histórico financeiro.
- Backup diário consistente de bancos, gzip, SHA256 e restauração de bytes verificada; sem exclusão automática. Dispositivo físico único ainda pode falhar: cópia externa não está configurada.
- Sem internet, nenhuma entrada/saída recebe preço inventado. Ao voltar preço válido, o ciclo gerencia posições existentes. Reinício preserva autorização demo e não reabre posições encerradas. Falha de integridade/persistência exige recuperação, não reset de conta.
- Supervisor atual inicia no login e repete por minuto. Reinício sem login exige registrar tarefas de startup como SYSTEM com administrador: `deploy/install-boot-recovery-admin.ps1`. Script preparado, não ativado na sessão sem privilégios; TLS/fontes devem ser retestados sob SYSTEM. Não há garantia de operação enquanto computador estiver desligado.

Endpoints locais: GET `/learning`, POST `/paper/learning` com `{ "enabled": true }`, sujeito à origem/read-only. Pausar aprendizado não liga execução. Arquivo de pesquisa: `work/public-feed/paper-learning.json`. Tentativas/modelos: `data/paper-learning.sqlite`. Histórico: `data/learning-history.sqlite`.

Primeira pesquisa real: nenhum candidato passou. Não foi aplicado modelo lucrativo fictício. A versão local precisa relatório e health verificados; a publicação de código não comprova 24h.
