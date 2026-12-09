/** Bounded public research, separate from wallets and order APIs. */
import {walkForwardResearch} from '../src/lib/validated-research';
const symbol=process.argv[2]??'BTCUSDT',interval=process.argv[3]??'4h';
if(!['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','LINKUSDT'].includes(symbol)||!['4h','1d'].includes(interval))throw Error('Unsupported research universe/timeframe');
const step=interval==='4h'?14400:86400;
let raw:(number|string)[][];
if(process.argv.includes('--cached'))raw=await Bun.file(new URL(`../research-input/${symbol}-${interval}.json`,import.meta.url)).json();
else {
 const response=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=1000`,{signal:AbortSignal.timeout(20000),redirect:'error'});
 if(!response.ok)throw Error(`Public feed HTTP ${response.status}`);raw=await response.json() as (number|string)[][];
}
const rows=raw.map(k=>({time:Number(k[0])/1000,open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5]})).filter(c=>c.time+step<=Date.now()/1000);
const report={...walkForwardResearch(rows,step),symbol,source:'binance_public',observedAt:new Date().toISOString(),
 dataSha256:new Bun.CryptoHasher('sha256').update(JSON.stringify(rows)).digest('hex'),range:{start:rows[0].time,end:rows.at(-1)!.time}};
const dir=new URL('../research-output/',import.meta.url).pathname;
// Bun.write creates the parent; output path is fixed by symbol/timeframe allowlists.
const file=new URL(`../research-output/${symbol}-${interval}.json`,import.meta.url);
await Bun.write(file,JSON.stringify(report,null,2));
console.log(JSON.stringify({symbol,interval,rows:rows.length,final:report.final.costs.map(c=>({costMultiplier:c.multiplier,net:c.metrics.netUsd,buyHold:c.metrics.buyHoldNetUsd,drawdown:c.metrics.maxDrawdownPct,trades:c.metrics.closed})),promotionAllowed:false}));
