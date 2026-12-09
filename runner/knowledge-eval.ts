/** Optional local embedding experiment. Measures retrieval, never modifies trading. */
import {SOURCED_CORPUS,groundedContext} from '../src/lib/sourced-knowledge';
const cases=[{q:'lookahead causalidade backtest',id:'freqtrade-lookahead'},
 {q:'fila latência replay execução',id:'nautilus-replay'},
 {q:'treino experimentos parâmetros artefatos',id:'qlib-workflow'},
 {q:'swing ATR momentum custos',id:'own-swing-protocol'}];
const input=[...SOURCED_CORPUS.map(d=>'search_document: '+d.title+' '+d.text),...cases.map(c=>'search_query: '+c.q)];
const r=await fetch('http://127.0.0.1:8080/api/embed',{method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),headers:{'Content-Type':'application/json'},body:JSON.stringify({model:'nomic-embed-text:v1.5',input,keep_alive:'0',options:{num_gpu:0}})});
if(!r.ok)throw Error(`Embedding HTTP ${r.status}`);
const {embeddings}=await r.json() as {embeddings:number[][]};
if(embeddings.length!==input.length||embeddings.some(v=>!v.length||!v.every(Number.isFinite)))throw Error('Invalid embeddings');
const cosine=(a:number[],b:number[])=>a.reduce((s,x,i)=>s+x*b[i],0)/Math.sqrt(a.reduce((s,x)=>s+x*x,0)*b.reduce((s,x)=>s+x*x,0));
const results=cases.map((c,i)=>{const dense=SOURCED_CORPUS.map((d,j)=>({id:d.id,score:cosine(embeddings[j],embeddings[SOURCED_CORPUS.length+i])})).sort((a,b)=>b.score-a.score);const sparse=groundedContext(c.q);const fused=SOURCED_CORPUS.map(d=>({id:d.id,score:(dense.findIndex(x=>x.id===d.id)>=0?1/(60+dense.findIndex(x=>x.id===d.id)+1):0)+(sparse.findIndex(x=>x.id===d.id)>=0?1/(60+sparse.findIndex(x=>x.id===d.id)+1):0)})).sort((a,b)=>b.score-a.score);return {question:c.q,expected:c.id,bm25Top1:sparse[0]?.id,denseTop1:dense[0].id,hybridTop1:fused[0].id,hybridHit:fused[0].id===c.id};});
const report={mode:'RESEARCH_ONLY',model:'nomic-embed-text:v1.5',documents:SOURCED_CORPUS.length,queries:cases.length,results,
 hybridRecallAt1:results.filter(r=>r.hybridHit).length/results.length,
 limitations:'Four hand-authored cases on four short documents only; not a general RAG benchmark. No automatic replacement of BM25.'};
await Bun.write(new URL('../research-output/knowledge-eval.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
