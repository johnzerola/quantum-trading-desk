# Compra e venda simuladas — teste técnico

O runner local possui `POST /paper/execution-check`, protegido pelas mesmas regras de origem/read-only do core. Exige JSON `{ "confirmPaper": true }` e automação já habilitada. Não retoma entradas pausadas.

O teste abre uma única posição LONG de US$ 20 fictícios em BTCUSDT com cotação pública fresca e custos compartilhados. O gerenciador normal fecha por stop/alvo ou após 60 segundos, quando houver preço fresco e um novo ciclo. Sem preço válido, não inventa fechamento.

Limites: cinco posições totais, caixa, kill switch, orçamento diário de até US$ 3 e uma entrada de teste por 24 horas. Repetir o pedido nesse período retorna a operação existente. Nenhum pedido é enviado à corretora.

Identificação: `technical-execution-check` / `technical-round-trip-v1`. Está no ledger e afeta o saldo fictício com taxas reais modeladas; fica excluído dos indicadores de qualidade de estratégia no auditor. Não é aprendizado, sinal de mercado ou comprovação de rentabilidade.

Esse teste confirma o caminho entrada → persistência → saída → contabilização. Não demonstra que uma estratégia produzirá sinais todos os dias. Os pilotos e candidatos QuantLab continuam avaliando sinais automaticamente e só entram quando suas regras e risco permitem.

`runner/execution-check.ts` contém a regra pura testada. A integração HTTP em `runner/paper-server.ts` foi aplicada na instalação local; o backend remoto anterior ainda precisa receber a integração completa das mudanças locais antes de expor essa rota.
