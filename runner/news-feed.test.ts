import {test,expect} from 'bun:test';
import {newsSnapshot} from './news-feed';
const now=1_800_000_000_000;
const item={title:'Bitcoin hack causes losses',link:'https://example.com/news',source:'test',publishedAt:now-1000,firstSeenAt:now};
const raw={source:'public_rss_https_windows_trust',observedAt:now,items:[item],sources:[{source:'test',ok:true,count:1}]};
test('stale or future snapshots are unavailable',()=>{
  expect(newsSnapshot(raw,now+600001).available).toBe(false);
  expect(newsSnapshot(raw,now-1).available).toBe(false);
  expect(newsSnapshot(null,now).available).toBe(false);
});
test('dedup, unsafe links and future items are filtered; no trade permission',()=>{
  const result=newsSnapshot({...raw,items:[item,item,{...item,link:'javascript:alert(1)'},{...item,title:'future',publishedAt:now+400000}]},now);
  expect(result.items.length).toBe(1);expect(result.ordersAllowed).toBe(false);
  expect((result.items[0] as any).sentiment).toBe('negativo');
  expect((result.items[0] as any).alerts).toContain('segurança');
});
test('failed publishers do not appear healthy',()=>{
  expect(newsSnapshot({...raw,items:[],sources:[{source:'test',ok:false}]},now).available).toBe(false);
});
