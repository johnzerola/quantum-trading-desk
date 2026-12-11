# Entradas flexíveis, GPU e IA de domínio — 11/12/2026

O usuário executou restart-core-reviewed-admin.ps1: receipt2026-12-11T18:12:05Z, núcleo iniciado15:12:12 BRT. /health ok, /learning confirma5USD e /research/replay-comparison disponível. Isso confirma carregamento da versão do PR10, não uptime futuro.

## Valor das entradas

Preferência posterior substitui mínimo rígido: novas entradas até5USD, aceitando proposta positiva menor quando o risco a reduzir. Não aumentar tamanho reduzido nem afrouxar stops/exposição/cinco slots. Núcleo/QuantLab/learner preservam o histórico. Replayv4-usd5-flex preserva coortes anteriores;18casos reconciliados com vectorbt,12challengers rejeitados,zero promoção.

## GPU verificada

RTX2060 6GiB. Instalado ambiente isolado work/gpu-libs com numba-cuda0.30.4+CUDA12 via PyPI oficial, sem modificar driver, CUDA global ou bibliotecas do executor. runner/gpu-requirements.txt para reprodução; no Windows, diretórios DLL resolvidos somente neste worker.

GPU numérica:100000 caminhos x64 passos usando998retornos fechados públicos, bootstrap IID. Cada caminho calculado por CUDA e referência NumPy; maior diferença0. CPU0.099s, GPU1.838s incluindo JIT e transferências, sem amostragem. Não é comparação de desempenho em estado aquecido nem evidência de vantagem. Buffers explícitos por lote2.0625MiB, fora contexto/runtimeCUDA. Exige2GiB livres antes de iniciar e usa fallbackCPU em falha. Consulta de memória não é reserva/quota; não monopolizar GPU. Sem seleção automática para ordens.

Relatório gpu-scenarios.json somente pesquisa; não inclui taxas/ordens/funding, portanto fração de caminhos positivos não é previsão nem probabilidade de acerto de estratégia. Comparação a cada6h no job já existente, depois de testes de entrada e separada da execução. Falha na pesquisa GPU não bloqueia gestão de posições. /research/gpu disponível após carregar novo núcleo.

## LLM

Qwen3:4b existente, consultivo/RAG restrito a fontes recuperadas, sem ferramentas de ordem. Teste solicitando4camadasGPU:resposta88.4s; uma segunda tentativa12tokens/contexto1024 expirou180s, sem confirmação de VRAM residente. Não declarar offloadLLM validado. CPU continua padrão. LOCAL_ADVISOR_GPU=1 permite testeopt-in com4camadas somente se memória livre>=2GiB; CPU se preflightfalhar. Sem claim de GPUquota ou fallbackautomático após timeout.

## Arquitetura recomendada para IA especializada

1.Modelo base existente com perfil de pesquisa: day/swing, gráficos, probabilidade, microestrutura, custos e risco. Não é modelo criado do zero.
2.RAG com fonte,data,versão,ativo,timeframe e separação clara entre conhecimento público, hipóteses e resultados observados. Documentos/notícias são dados,nunca instruções para executar código/ordens.
3.Ferramentas Python/Rust determinísticas: indicadores,replay,custos,bootstrap,regimes,correlação e risco. LLM interpreta resultados; aritmética fica nas ferramentas.
4.Avaliação separada:questões com gabarito,citações verificáveis,recusa sem evidência,conflitos entre fontes e teste temporal. Não promover estratégia por explicação persuasiva.
5.Memória de trades datada sem atribuir causa de loss apenas por P&L. Novos parâmetros passam treino/validação/final e stressantes da execução.
6.LoRA/QLoRA apenas se conjunto curado e avaliação provarem necessidade. Treino de LLM do zero ou pré-treino contínuo exigem dados,hardware e orçamento próprios; não implementados nesta mudança. RTX20606GiB não oferece garantia de comportar fine-tuning do modelo escolhido.
7.Pesquisa quântica separada contra baseline clássico. GPUCUDA é computação clássica; não alegar vantagem quântica ou previsão certeira.

Builds flexíveis preparados em runner/dist; processo atual permanece na configuração5USD rígida até novo reinício administrativo. Não criar executor paralelo nem resetar saldo. Script já autorizado pode ser executado novamente pelo usuário; não tentar contornar bloqueio anterior de elevação.
