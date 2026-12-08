import {test,expect} from 'bun:test';
import {runtimeCoverage} from '../src/lib/runtime-coverage';
test('a short healthy run cannot claim 24 hours',()=>{
 const now=1800000000000;
 expect(runtimeCoverage([{at:now-60000,state:'healthy',available:true},{at:now,state:'healthy',available:true}],now).covers24hWindow).toBe(false);
 expect(runtimeCoverage([],now).observedSpanHours).toBe(0);
});
test('full sampling window detects missing observations',()=>{
 const now=1800000000000,rows=Array.from({length:1441},(_,i)=>({at:now-86400000+i*60000,state:'healthy',available:true}));
 expect(runtimeCoverage(rows,now).covers24hWindow).toBe(true);
 expect(runtimeCoverage(rows,now).healthy24hEvidence).toBe(true);
 expect(runtimeCoverage(rows.filter((_,i)=>i<100||i>110),now).covers24hWindow).toBe(false);
});
test('a sampled full day with failures is not healthy uninterrupted evidence',()=>{
 const now=1800000000000,rows=Array.from({length:1441},(_,i)=>({at:now-86400000+i*60000,state:'healthy',available:true}));
 rows[100].state='error';
 const report=runtimeCoverage(rows,now);
 expect(report.covers24hWindow).toBe(true);
 expect(report.healthy24hEvidence).toBe(false);
 expect(report.unhealthyObservations).toBe(1);
});
