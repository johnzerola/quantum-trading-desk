# Demo de US$5 e capacidade local — 11/12/2026

Novas entradas automáticas: exatamente US$5; se o tamanho permitido pelo risco for menor, recusar em vez de ampliar a exposição. Até cinco posições e orçamentos anteriores preservados. Posições antigas não são redimensionadas nem apagadas. O tamanho menor não aumenta evidência estatística: ainda exige sinais válidos, custos e validação fora da amostra.

Contrato paper-replay-net-v3-usd5 invalida modelos da configuração anterior e cria coortes novas preservando experimentos antigos. Replay e planner independente usam o mesmo tamanho, orçamento de stop e mínimo. Reconciliação final: 18 casos coincidentes/97 avaliações, não ordens reais. Menos trades de pesquisa: stops largos são recusados quando a regra de US$5 ultrapassaria o orçamento de risco. Não flexibilizar o orçamento para aumentar atividade. Documento anterior v2 permanece como evidência histórica de US$20.

Testes: 26 Bun (sizing, aprendizado, custos, slots, oportunidades, swing), 7 Python de reconciliação; builds core/learner. Doze challengers rejeitados, zero promoção.

## Recursos observados

Windows 16GB RAM, aproximadamente 4GB livres no início da medição; C:10.3GiB livres, G:58.6GiB. Dados0.171GiB, logs0.016GiB, backups0.107GiB, bibliotecas científicas0.614GiB. Isso não é tamanho total do projeto/modelos nem previsão de crescimento. Núcleo cerca de45MiB de working set nesta amostra; processos SYSTEM e pesquisas têm consumo adicional e picos não medidos. Não apagar histórico para liberar espaço automaticamente.

Docker sem daemon ativo; execução atual nativa do Windows com watchdog/tarefas. Não iniciar a antiga cópia Docker em paralelo, para evitar disputa de porta/carteira. Para disponibilidade local, computador ligado, sem suspensão, rede e disco disponíveis; watchdog não protege contra falta de energia ou falha física.

RTX2060 6GiB, aproximadamente4GiB VRAM já ocupados na leitura. Cálculos atuais NumPy/MonteCarlo usam CPU, consultor num_gpu=0. Não ativar carga GPU concorrente sem medir memória/latência. Mais simulações não provam melhor previsão.

Qwen3:4b instalado via Ollama junto de modelos visuais2b e embeddings. Consultor de pesquisa separado, sem ferramentas/ordens, com fontes locais recuperadas; não é LLM próprio nem treino contínuo de pesos. Corrigida URL local de8080 para11434, que estava respondendo; rejeitar resposta placeholder/curta. Teste consultivo respondeu em71.4s CPU com129tokens, três IDs de fontes válidos e zero escrita na carteira. Schema/IDs não comprovam exatidão semântica; resposta ficou cortada pelo limite, não usar para timing de ordens.

## Hospedagem recomendada

Para motor+painel sem LLM residente: Linux x86_64, 2vCPU,4GB RAM,80GB SSD é ponto inicial a medir.8GB dá mais margem para pesquisas/LLM pequeno, sem garantia de desempenho. Sem necessidade de GPU na VPS para este executor.

AWS Lightsail Linux IPv4:4GB/2vCPU/80GB US$24/mês;8GB/2vCPU/160GB US$44/mês, antes de extras/impostos. Fonte https://aws.amazon.com/lightsail/pricing/ consultada11/12/2026. Hetzner Cloud alternativa, conferir região/disponibilidade/preço no console https://www.hetzner.com/cloud/.

Cloudflare Workers tem128MB e execução orientada a invocações; não hospeda este processo Bun/Python/SQLite sem reescrever a arquitetura. Cloudflare Containers é outro produto, pago por recursos/tempo e com persistência a adaptar; não é VPS grátis24h. https://developers.cloudflare.com/workers/platform/limits/ e https://developers.cloudflare.com/containers/platform/pricing/. Pode manter painel/proxy na Cloudflare e motor em VPS, após configurar autenticação/rede/persistência.

## Carregamento local pendente

Bundles novos compilados em runner/dist. Reinício administrativo bloqueado por revisão automática ('blocked by policy'); processo em execução ainda antigo. Não declarar US$5 ativo nem novas rotas carregadas até startedAt mudar e /learning e /quantlab comprovarem stake5. Operador pode abrir PowerShell como administrador e executar deploy/restart-core-reviewed-admin.ps1 -RestartQuantlab. Script verifica executável/listener antes de reiniciar, sem reset financeiro. Não criar segundo executor em outra porta/carteira para contornar esse bloqueio.
