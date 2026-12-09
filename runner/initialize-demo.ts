/** Explicit NEW fictitious account only. Never replaces existing history or runs on server startup. */
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {DurableStore} from './durable-store';
import {PLAYBOOKS} from '../src/lib/agent-playbooks';
import {DEFAULT_LIMITS} from '../src/lib/trading';
import {newForward} from '../src/lib/continuous-demo';
import {newQuantlabDemo} from '../src/lib/quantlab-demo';
import {newTeam} from '../src/lib/team-council';
export function initializeDemo(path:string){
 const target=resolve(path);if(existsSync(target)||existsSync(target+'.sqlite'))throw Error('Account already exists; never overwrite or reset it.');
 const state={operations:[],strategies:PLAYBOOKS.map(x=>x.strategy),assignments:Object.fromEntries(PLAYBOOKS.map(x=>[x.agentId,x.strategy.id])),
  agentIds:PLAYBOOKS.map(x=>x.agentId),limits:{...DEFAULT_LIMITS},symbol:'BTCUSDT',automation:false,forward:newForward(),quantlabDemo:newQuantlabDemo(),team:newTeam(),
  risk:{date:new Date().toISOString().slice(0,10),dayStart:10000,peak:10000},researchReports:[],evolution:[],notes:[],lastRunAt:null,lastError:null};
 const store=new DurableStore(target);try{store.save(JSON.stringify(state))}finally{store.database.close()}
 return {mode:'NEW_PAPER_ACCOUNT',path:target+'.sqlite',initialUsd:10000,automation:false};
}
if(import.meta.main){
 if(process.argv.length!==4||process.argv[2]!=='--new-account')throw Error('Usage: bun initialize-demo.js --new-account /data/paper-state.json');
 console.log(JSON.stringify(initializeDemo(process.argv[3])));
}
