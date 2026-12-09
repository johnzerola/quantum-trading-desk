/** Isolated runner smoke. Never imports user balances or enables automation. */
import {mkdtemp,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {initializeDemo} from './initialize-demo';
const root=await mkdtemp(join(tmpdir(),'qtd-vps-smoke-'));
initializeDemo(join(root,'state.json'));
const env: Record<string,string>={};
for(const key of ['SYSTEMROOT','WINDIR','PATH','TEMP','TMP']) if(process.env[key])env[key]=process.env[key]!;
Object.assign(env,{PORT:'18887',RUNNER_HOST:'127.0.0.1',RUNNER_READ_ONLY:'true',CORS_ORIGIN:'http://localhost:8080',DATA_FILE:join(root,'state.json')});
const report:Record<string,unknown>={mode:'PAPER_ONLY',isolated:true,checks:{}};
const child=Bun.spawn([process.execPath,'run','runner/paper-server.ts'],{env,stdout:'ignore',stderr:'ignore'});
try {
 let response:Response|undefined;
 for(let i=0;i<40;i++){try{response=await fetch('http://127.0.0.1:18887/health');if(response.ok)break;}catch{} await Bun.sleep(250);}
 if(!response?.ok)throw Error('Runner failed readiness');
 const health=await response.json();if(health.automation!==false)throw Error('Unexpected automation');
 const mutation=await fetch('http://127.0.0.1:18887/paper/automation',{method:'POST',headers:{Origin:'http://localhost:8080','Content-Type':'application/json'},body:JSON.stringify({enabled:true})});
 if(mutation.status!==403)throw Error('Mutation allowed');
 report.checks={readiness:true,automation_disabled:true,mutation_denied:true};
}finally{child.kill();await child.exited;}
const bad=join(root,'corrupt.json');await writeFile(bad,'{invalid');
const broken=Bun.spawn([process.execPath,'run','runner/paper-server.ts'],{env:{...env,DATA_FILE:bad},stdout:'ignore',stderr:'ignore'});
const code=await Promise.race([broken.exited,Bun.sleep(10000).then(()=>{broken.kill();throw Error('Corrupt state did not fail closed')})]);
if(code===0 || await readFile(bad,'utf8')!=='{invalid')throw Error('Corrupt state was reset');
report.corrupted_state_rejected=true;report.no_user_data_touched=true;
await Bun.write('../vps-smoke.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
