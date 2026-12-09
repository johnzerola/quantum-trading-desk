import {test,expect} from 'bun:test';
import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
test('separate forward wallet opens and closes without touching main account and survives reopen',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'range-forward-'));
 const moduleUrl=new URL('./range-shadow.ts',import.meta.url).href;
 const code=`import {rangeShadowCycle,rangeShadowReport} from ${JSON.stringify(moduleUrl)};
 const now=1800000000000;
 const groups=Array.from({length:61},(_,i)=>{const close=i===59?95:i===60?96:100+(i%2?1:-1);return {time:now/1000-(61-i)*300,open:close,high:close+1,low:close-1,close,volume:10}});
 const rows=groups.flatMap(c=>Array.from({length:5},(_,i)=>({...c,time:c.time+i*60,volume:2})));
 const context={mode:'RESEARCH_ONLY',at:now,reports:[{symbol:'BTCUSDT',technical:{at:now-14400000,close:95,ema20:96,ema50:97,ema200:100,adx:14,rsi:50,atrPct:1,volumeRatio:.9}}]};
 rangeShadowCycle(rows,context,96,now);const opened=rangeShadowReport({BTCUSDT:96}).operations.filter(o=>o.status==='open').length;
 rangeShadowCycle(rows,context,101,now+60000);const r=rangeShadowReport({BTCUSDT:101});console.log(JSON.stringify({opened,closed:r.operations.filter(o=>o.status==='closed').length,mutations:r.mainWalletMutations}));`;
 const p=Bun.spawn([process.execPath,'-e',code],{env:{...process.env,DATA_FILE:join(dir,'unused-main.json')},stdout:'pipe',stderr:'pipe'});
 const out=await new Response(p.stdout).text(),err=await new Response(p.stderr).text();expect(await p.exited,err).toBe(0);
 const r=JSON.parse(out.trim());expect(r.opened).toBe(1);expect(r.closed).toBe(1);expect(r.mutations).toBe(0);
 const verify=Bun.spawn([process.execPath,'-e',`import {rangeShadowReport} from ${JSON.stringify(moduleUrl)};console.log(rangeShadowReport({BTCUSDT:101}).operations.length)`],{env:{...process.env,DATA_FILE:join(dir,'unused-main.json')},stdout:'pipe',stderr:'pipe'});
 expect((await new Response(verify.stdout).text()).trim()).toBe('1');expect(await verify.exited).toBe(0);
});
