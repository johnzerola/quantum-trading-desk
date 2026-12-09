import {test,expect} from 'bun:test';
import {blockBootstrap,robustnessReport} from '../src/lib/robustness-engine';
import type {Operation} from '../src/lib/agents';
test('bootstrap reproducible, bounded, does not turn losses into an edge',()=>{
 const a=blockBootstrap([-1,-2,-3],100,2),b=blockBootstrap([-1,-2,-3],100,2);
 expect(a).toEqual(b);if(a.available){expect(a.positiveMeanResampleFraction).toBe(0);expect(a.meanPnlResamplingInterval95[1]).toBeLessThan(0)}
 expect(()=>blockBootstrap([NaN],100,1)).toThrow();expect(()=>blockBootstrap([1],100001,1)).toThrow();
 expect(blockBootstrap([]).available).toBe(false);
});
test('high win rate can lose after costs; no forced trading or reactivation',()=>{
 const ops=Array.from({length:10},(_,i)=>({id:String(i),agentId:'x',symbol:'BTCUSDT',side:'LONG',status:'closed',
 simulated:true,entry:100,exit:i<9?100.1:98,quantity:1,feeIn:.01,feeOut:.01,closedAt:i+1} as Operation));
 const before=JSON.stringify(ops),report=robustnessReport(ops,1000);
 expect(report.overall.netUsd).toBeLessThan(0);expect(report.promotionAllowed).toBe(false);
 expect(report.overall.winRate).toBe(.9);
 expect(report.dailyGoal.forcedTrades).toBe(false);expect(JSON.stringify(ops)).toBe(before);
 expect(report.overall.status).toBe('INSUFFICIENT_SAMPLE');
});
