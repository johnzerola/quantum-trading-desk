import {coreWatchdog} from './core-watchdog';
let stopping=false;let child:ReturnType<typeof Bun.spawn>|null=null;
const stop=()=>{stopping=true;child?.kill('SIGTERM')};process.on('SIGTERM',stop);process.on('SIGINT',stop);
while(!stopping){
 const started=Date.now();let exited=false,stuck=0,lastCheck=0;
 child=Bun.spawn([process.execPath,'run','/app/paper-server.js'],{env:process.env,stdout:'inherit',stderr:'inherit'});
 void child.exited.then(()=>{exited=true});
 await Bun.write('/tmp/trade-core-supervisor.json',JSON.stringify({pid:child.pid,started,mode:'PAPER_ONLY'}));
 while(!stopping&&!exited){
  await Bun.sleep(1000);if(Date.now()-started<180000||Date.now()-lastCheck<15000)continue;lastCheck=Date.now();
  let health:any=null;try{const r=await fetch('http://127.0.0.1:8787/health',{signal:AbortSignal.timeout(5000)});if(r.ok)health=await r.json()}catch{}
  const check=coreWatchdog(health,stuck);stuck=check.stuck;
  if(check.recover){console.error('core_watchdog_recover_stuck_executor');child.kill('SIGKILL');break;}
  if(check.blocked)console.error('core_watchdog_integrity_blocked_no_reset');
 }
 await child.exited;
 if(!stopping){console.error('core_executor_exited_retry_after_15s');for(let i=0;i<15&&!stopping;i++)await Bun.sleep(1000)}
}
