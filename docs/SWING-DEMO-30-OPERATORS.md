# Swing demo e 30 cadastros —22/12/2026

Pedido: reduzir impacto de custos por giro e duplicar15agentes para30comreserva. Não significa30LLMsnem30posições. Mantém5posições simultâneas,stakeaté5USD,redução porrisco,e carteira única.

## Execução proposta

Atlas:tendênciaLONG1h;Boreal:tendênciaSHORT1h;Orion:rompimento4h. Confirmação15m mais contexto4h existente,volume0.8x,EMA20/50/200,ATR14(stop2ATR,mínimo0.5%,sem cortarstopacimade5%),alvo2xstop dentrodoslimites0.9..15%. Orçamento estimado0.20USDporstop,inclui0.30%custobase,notionalmin(5,0.20/((stop+0.30)/100)). Gaps podem ultrapassar orçamento. Até24hporposição,sem promessa decarregamentoporváriosdias.

DozeestratégiasQuantLabmantêmsuasregrasdeentradaoriginais15m/4h;novo horizonte máximo24hparaentradasfuturas. Modelos antigos challengers não foramvalidadosnessenovohorizonte:são recusadospara novasentradas. Não reescrever saídasdeposiçõesjáabertas;botExitusaop.stopLossPct/takeProfitPct/maxHoldMspersistidos. As regras existentesnãoforamconvertidasematé30novasestratégiasvalidadas.

Mais15perfisdepesquisa/reserva comIDspróprios,rotuladossemexecução.Não estão na lista permitida de executores: cadastro não significa teste nem aprovação. Só5vagasexistentesexecutam;mais15nomesnãoaumentamorisco. Rodízio/retiradaanteriorespreservados.

Modelos1mantigoscontinuamsendopesquisadosmasnãoaplicadosaos3pilotsswing. Oaprendiz1mnãodeveserapresentadocomoaprendizswing. Novovalidadordeswing/qualificação automática completa das15reservas ainda é pendente;regrafixaswingéexperimentoautorizadodedemo,nãopromoçãodeestratégiacomvantagemdemonstrada.

## Dados e pesquisas

Observadorswing_io.pyéprocessoseparadodeobservaçãopública,semordens,credenciaisoucarteira.Travadeprocesso,datafresh<=180se respostausacandlesfechados. PuxaBTCETH15m/1h/4h,1milvelasporpar/timeframe;60sentreciclos.Ausênciadefeedbloqueiapilotosnovossemvoltara1m. Watchdogsupervisionaobservador;comparação6hsem ordens. Bibliotecas swing isoladaswork/swing-libs;dependências antigas incompletasnãoforammisturadasnaAPI.

ComparaçãoinicialdetendênciaEMA,netdecustos1x/2x/3x:BTC15m -0.558/-1.554/-5.371USD;BTC1h -0.558/-0.914/-1.440;BTC4h +1.614/+1.064/+0.857;ETH15m -0.602/-1.071/-2.071;ETH1h -0.696/-1.042/-1.694;ETH4h +1.167/+0.889/+0.514. Sãoresultadoshistóricosdemontantesaté5USDnãooperaçõesregistradasnacarteira. Estudonãoincluiconfirmação15mforwardcompleta,nemtodosgates.Prazosjanelasdistintos:nãoordenarporP&Labscomosefossemesmoperíodo.Semaprovaçãoautomática.

Dados congeladosSHA256emdata/swing-review e relatório públicoSWING-COST-REVIEW-2026-12-22.json. Positividade4hnessaamostranãoprovalucrofuturo. Menorfrequêncianãogaranteacertomaior.

## Testes e carregamento

Bun:swinggate3,roster1,QuantLab7aprovados;Python:sinaisfechados/stopATR/futuro3aprovados.Buildcoreaprovado.Posições/financeiro intactos. Observadorfoiiniciado pelo watchdog e estágerandofeed6sinaiscomnenhumaentradaelegívelnoprimeiroteste.

OprocessocoreSYSTEMaindaéoversãoanterioratéumreinícioadministrativo.Bundlenovoemrunner/dist/paper-server.js. Scriptdeploy/restart-core-reviewed-admin.ps1podeserexecutadopelousuárioemPowerShelladministrador.Nãocriarseggundoexecutor.NãoénecessárioreiniciarQuantLabbridgeparaestasalteraçõesdoobservador.Confirmar/health.startedAtnovo,/operators.totalSeats30 e/research/swingdisponível.
