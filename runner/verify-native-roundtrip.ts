/** Explicit diagnostic account, isolated from the trading wallet. Real public prices, fictitious fills. */
import {DurableStore} from './durable-store';
import {openPaper,closePaper,netPnlOf,paperAccount} from '../src/lib/trading';
import type {Operation} from '../src/lib/agents';
import {join} from 'node:path';
const root=process.env.NATIVE_ROOT??'G:/Quantum-Trading-Desk';
const feed=process.env.PUBLIC_FEED_DIR??join(root,'source/work/public-feed');
const diagnostics=process.env.DIAGNOSTIC_DIR??join(root,'recovery-20261201');
const price=async()=>{
 const r=await Bun.file(join(feed,'price-BTCUSDT.json')).json();
 if(r.source!=='binance_public_https_windows_trust'||Date.now()-r.observedAt>15000||Date.now()<r.observedAt)throw Error('Fresh real quote unavailable');
 if(typeof r.payload==='string'&&new Bun.CryptoHasher('sha256').update(r.payload).digest('hex')!==r.sha256)throw Error('Feed checksum mismatch');
 const data=r.payload?JSON.parse(r.payload):r.data;const p=Number(data.price);if(!(p>0)||!Number.isFinite(p))throw Error('Invalid quote');return p;
};
const file=join(diagnostics,'diagnostic-'+Date.now()+'.json');
let store=new DurableStore(file);const costs={feePct:.1,slippagePct:.05};
let state={operations:[] as Operation[],strategies:[],limits:costs,automation:false,mode:'ISOLATED_DIAGNOSTIC_ONLY'};
store.save(JSON.stringify(state));
const first=await price();const op:Operation={id:crypto.randomUUID(),agentId:'isolated-test',symbol:'BTCUSDT',side:'LONG',status:'open',simulated:true,openedAt:Date.now(),...openPaper(first,'LONG',20,costs)};
state.operations.push(op);store.save(JSON.stringify(state));store.close();
store=new DurableStore(file);state=store.load() as typeof state;
if(state.operations[0].id!==op.id||state.operations[0].status!=='open')throw Error('Position did not survive reopen');
await Bun.sleep(1200);const second=await price();Object.assign(state.operations[0],closePaper(state.operations[0],second),{status:'closed',closedAt:Date.now()});
store.save(JSON.stringify(state));store.close();store=new DurableStore(file);const recovered=store.load() as typeof state;
const account=paperAccount(recovered.operations,{});const result={mode:'ISOLATED_DIAGNOSTIC_ONLY',at:Date.now(),firstPublicPrice:first,secondPublicPrice:second,closed:recovered.operations[0].status==='closed',netUsd:netPnlOf(recovered.operations[0]),balance:account.equity,fees:account.fees,store:file+'.sqlite',mainWalletMutations:0};
store.close();await Bun.write(join(diagnostics,'roundtrip-proof.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
