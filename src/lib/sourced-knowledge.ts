import {searchKnowledge,type KnowledgeDoc} from './knowledge-rag';
export type SourcedDoc=KnowledgeDoc & {url:string;version:string;publishedAt?:number;ingestedAt:number};
export const SOURCED_CORPUS:SourcedDoc[]=[
 {id:'freqtrade-lookahead',title:'Viés de dados futuros',text:'Indicadores e sinais devem usar somente informações disponíveis no instante de decisão. Alterar candles futuros não pode mudar sinais passados.',source:'cripto',tags:['lookahead','causalidade','backtest'],url:'https://www.freqtrade.io/en/stable/lookahead-analysis/',version:'2026-11-22',ingestedAt:Date.UTC(2026,10,22)},
 {id:'nautilus-replay',title:'Replay e execução por eventos',text:'Backtesting processa eventos históricos. Um preenchimento em OHLC não equivale a simular fila, latência e profundidade do livro.',source:'cripto',tags:['replay','execução','liquidez'],url:'https://nautilustrader.io/docs/latest/concepts/backtesting/',version:'2026-11-22',ingestedAt:Date.UTC(2026,10,22)},
 {id:'qlib-workflow',title:'Experimentos quantitativos',text:'Separar carregamento, processamento, treino, inferência e avaliação. Registrar dados, parâmetros, resultados e artefatos de cada execução.',source:'cripto',tags:['experimentos','treino','validação'],url:'https://qlib.readthedocs.io/en/latest/component/workflow.html',version:'2026-11-22',ingestedAt:Date.UTC(2026,10,22)},
 {id:'own-swing-protocol',title:'Protocolo experimental de swing',text:'Estudar tendência, momentum e rompimento em 4h ou diário com stops ATR, fills na próxima abertura, custos e final holdout. Isto é protocolo de pesquisa, não estratégia comprovada.',source:'usuário',tags:['swing','ATR','custos','momentum'],url:'https://github.com/johnzerola/quantum-trading-desk',version:'research-v1',ingestedAt:Date.UTC(2026,10,22)},
];
export function groundedContext(query:string,at=Date.now(),maxChars=6000){
 if(query.length>1000||maxChars<100||maxChars>8000)throw Error('Query/context limit');
 const available=SOURCED_CORPUS.filter(d=>d.ingestedAt<=at && (!d.publishedAt||d.publishedAt<=at));
 const found=searchKnowledge(available,query,4);let used=0;
 return found.filter(d=>{used+=d.text.length+d.title.length;return used<=maxChars}).map(d=>({...d,url:available.find(x=>x.id===d.id)!.url}));
}
export function validateGroundedAnswer(value:unknown,ids:string[]){
 if(!value||typeof value!=='object')return false;const a=value as Record<string,unknown>;
 return typeof a.explanation==='string'&&a.explanation.length<=2500&&typeof a.abstain==='boolean'&&Array.isArray(a.evidence)&&a.evidence.every(id=>typeof id==='string'&&ids.includes(id))&&(a.abstain===true||a.evidence.length>0);
}
