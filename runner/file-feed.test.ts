import {test,expect} from 'bun:test';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {installFileFeed} from './file-feed';
test('file feed refuses stale prices and unknown source',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'public-feed-test-'));const prior=process.env.PUBLIC_FEED_DIR;const original=globalThis.fetch;
 try{process.env.PUBLIC_FEED_DIR=dir;installFileFeed();const file=join(dir,'price-BTCUSDT.json');
  await Bun.write(file,JSON.stringify({observedAt:Date.now(),source:'binance_public_https_windows_trust',data:{price:'100'}}));
  expect((await (await fetch('https://data-api.binance.vision/api/v3/ticker/price?symbol=BTCUSDT')).json()).price).toBe('100');
  await Bun.write(file,JSON.stringify({observedAt:Date.now()-30000,source:'binance_public_https_windows_trust',data:{price:'100'}}));
  await expect(fetch('https://data-api.binance.vision/api/v3/ticker/price?symbol=BTCUSDT')).rejects.toThrow('stale');
  await Bun.write(file,JSON.stringify({observedAt:Date.now(),source:'unknown',data:{price:'100'}}));
  await expect(fetch('https://data-api.binance.vision/api/v3/ticker/price?symbol=BTCUSDT')).rejects.toThrow('provenance');
 }finally{globalThis.fetch=original;if(prior===undefined)delete process.env.PUBLIC_FEED_DIR;else process.env.PUBLIC_FEED_DIR=prior;}
});
test('partial JSON retries boundedly and checksum corruption fails closed',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'snapshot-test-'));const original=globalThis.fetch;const prior=process.env.PUBLIC_FEED_DIR;
 try{process.env.PUBLIC_FEED_DIR=dir;installFileFeed();const file=join(dir,'price-BTCUSDT.json');
  await Bun.write(file,'{partial');await expect(fetch('https://data-api.binance.vision/api/v3/ticker/price?symbol=BTCUSDT')).rejects.toThrow('snapshot unavailable');
  const payload=JSON.stringify({symbol:'BTCUSDT',price:'100'});
  await Bun.write(file,JSON.stringify({observedAt:Date.now(),source:'binance_public_https_windows_trust',payload,sha256:'bad'}));
  await expect(fetch('https://data-api.binance.vision/api/v3/ticker/price?symbol=BTCUSDT')).rejects.toThrow('checksum');
  await Bun.write(file,JSON.stringify({observedAt:Date.now(),source:'binance_public_https_windows_trust',payload,sha256:new Bun.CryptoHasher('sha256').update(payload).digest('hex')}));
  expect((await(await fetch('https://data-api.binance.vision/api/v3/ticker/price?symbol=BTCUSDT')).json()).price).toBe('100');
 }finally{globalThis.fetch=original;if(prior===undefined)delete process.env.PUBLIC_FEED_DIR;else process.env.PUBLIC_FEED_DIR=prior;}
});
