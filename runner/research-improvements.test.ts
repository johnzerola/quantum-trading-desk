import {test,expect} from 'bun:test';
import {estimateBook} from '../src/lib/execution-observer';
import {newsAllowsEntry,compareNewsFilter} from '../src/lib/news-experiments';
import {validateNewsAI} from './news-feed';
const now=1_800_000_000_000;
const book={source:'binance_public_https_windows_trust',symbol:'BTCUSDT',observedAt:now,data:{asks:[['101','1'],['102','2']],bids:[['99','1'],['98','2']]}};
test('book walks depth and includes both fees without executing',()=>{
 const r=estimateBook(book,150,.1,now);expect(r.buyVwap).toBeGreaterThan(101);
 expect(r.sellVwap).toBeLessThan(99);expect(r.roundTripCostUsd).toBeGreaterThan(r.feesUsd);expect(r.ordersAllowed).toBe(false);
});
test('book rejects crossed, stale and insufficient liquidity',()=>{
 expect(()=>estimateBook(book,20,.1,now+15001)).toThrow();
 expect(()=>estimateBook(book,10000,.1,now)).toThrow();
 expect(()=>estimateBook({...book,data:{...book.data,bids:[['102','1']]}},20,.1,now)).toThrow();
});
test('news filter never uses future knowledge or blocks existing positions',()=>{
 const events=[{id:'x',title:'Exchange hack',publishedAt:now-3600_000,firstSeenAt:now}];
 expect(newsAllowsEntry(events,(now-1)/1000)).toBe(true);
 expect(newsAllowsEntry(events,now/1000)).toBe(false);
 expect(newsAllowsEntry(events,(now+1800_000)/1000)).toBe(true);
 expect(newsAllowsEntry([{...events[0],publishedAt:null}],now/1000)).toBe(true);
});
test('AI unknown citations and stale answers discarded',()=>{
 const v={explanation:'Possível risco; confirmar fonte.',evidenceIds:['x'],abstain:false};
 const r={mode:'ADVISORY_ONLY',ordersAllowed:false,at:now,inputObservedAt:now-1000,
 sources:[{id:'x',title:'Headline',link:'https://example.com'}],answer:{bullish:{...v,explanation:'A hipótese favorável depende de confirmar os dados.'},bearish:v,risk:v}};
 expect(validateNewsAI(r,now).available).toBe(true);
 expect(validateNewsAI({...r,answer:{...r.answer,risk:{...v,evidenceIds:['invented']}}},now).available).toBe(false);
 expect(validateNewsAI(r,now+3600_001).available).toBe(false);
 expect(validateNewsAI({...r,answer:{...r.answer,risk:{...v,explanation:'Máximo 100 caracteres'}}},now).available).toBe(false);
});
test('counterfactual uses same selected strategy/costs and needs prospective history',()=>{
 const start=now/1000-1000*60;
 const rows=Array.from({length:1000},(_,i)=>{const p=100+i*.03+Math.sin(i/8);return {time:start+i*60,open:p,high:p+1,low:p-1,close:p+.1,volume:100}});
 const report=compareNewsFilter(rows,[{id:'future',title:'hack',firstSeenAt:now+1000,publishedAt:now}],60,now/1000);
 expect(report.status).toBe('COLLECTING_HISTORY');expect(report.promotionAllowed).toBe(false);
 expect(report.prefixAudit.passed).toBe(true);
 for(const x of report.comparisons){expect(x.baseline.rule).toBe(x.filtered.rule);expect(x.deltaNetUsd).toBe(0)}
});
