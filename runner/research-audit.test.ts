import {test,expect} from 'bun:test';
import {simulateBatch,bootstrapBatch,estimateParams,summarize,MONTE_CARLO_PATHS} from '../src/lib/montecarlo';
import {BASE_CORPUS,searchKnowledge} from '../src/lib/knowledge-rag';
test('Monte Carlo actually executes 10000 paths with full horizon',()=>{
 const paths=simulateBatch(100,0,0,24,MONTE_CARLO_PATHS);
 expect(paths.length).toBe(10000);expect(paths.every(p=>p.length===25 && p[24]===100)).toBe(true);
 expect(summarize(paths.map(p=>p[24]),100).p50).toBe(100);
});
test('mean log drift is not corrected for volatility twice',()=>{
 expect(simulateBatch(100,.01,.2,2,1,()=>0)[0][2]).toBeCloseTo(100*Math.exp(.02),10);
});
test('bootstrap reproduces the supplied historical returns',()=>{
 expect(bootstrapBatch(100,[Math.log(.9)],2,1,()=>.5)[0][2]).toBeCloseTo(81,10);
 expect(()=>bootstrapBatch(100,[],2,1)).toThrow();
});
test('invalid financial inputs fail instead of producing a probability',()=>{
 expect(()=>summarize([NaN],100)).toThrow();expect(()=>simulateBatch(100,0,-1,2,1)).toThrow();
 expect(()=>estimateParams([])).toThrow();
});
test('RAG has a corpus and retrieves cost risk and swing references',()=>{
 expect(BASE_CORPUS.length).toBeGreaterThan(10);
 const docs=searchKnowledge(BASE_CORPUS,'swing taxas slippage drawdown',5);
 expect(docs.length).toBeGreaterThan(0);expect(docs.every(d=>Number.isFinite(d.score)&&d.score>0)).toBe(true);
 expect(docs[0].id).toBeTruthy();
});
