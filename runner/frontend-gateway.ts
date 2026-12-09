/** Serve the compiled Node front-end and a fixed read-only same-origin backend proxy. */
import {frontendTarget} from './frontend-proxy';
import {automationControl} from './frontend-control';
const port=Number(process.env.FRONTEND_PORT??8090),ssrPort=Number(process.env.FRONTEND_SSR_PORT??8091);
const runner=new URL(process.env.FRONTEND_RUNNER_URL??'http://127.0.0.1:8787');
if(!['127.0.0.1','core'].includes(runner.hostname)||runner.protocol!=='http:'||runner.username||runner.password)throw Error('Only configured local/core backend is allowed');
const entry=process.env.FRONTEND_SERVER_ENTRY??'./.output/server/index.mjs';
if(!await Bun.file(entry).exists())throw Error('Compiled Node front-end unavailable; build with NITRO_PRESET=node-server first');
const node=process.env.NODE_EXECUTABLE??(process.platform==='win32'?'C:/Program Files/nodejs/node.exe':'node');
const child=Bun.spawn([node,entry],{env:{...process.env,HOST:'127.0.0.1',PORT:String(ssrPort),NITRO_HOST:'127.0.0.1',NITRO_PORT:String(ssrPort)},stdout:'inherit',stderr:'inherit'});
const server=Bun.serve({hostname:process.env.FRONTEND_HOST??'127.0.0.1',port,async fetch(request){
 if(new URL(request.url).pathname==='/frontend-health'){
  try{const r=await fetch(`http://127.0.0.1:${ssrPort}/`,{signal:AbortSignal.timeout(4000),redirect:'manual'});const ok=r.ok;await r.body?.cancel();return Response.json({ok,mode:'FRONTEND_OBSERVER',ordersAllowed:false},{status:ok?200:503})}catch{return Response.json({ok:false},{status:503})}
 }
 const {api,destination}=frontendTarget(request.url,runner.href,`http://127.0.0.1:${ssrPort}`);
 if(api&&request.method==='POST'&&new URL(request.url).pathname==='/trade-api/paper/automation'&&process.env.FRONTEND_LOCAL_CONTROLS==='true'){
  let body:string;try{if(Number(request.headers.get('content-length')??0)>256)throw Error();body=await request.text();const command=automationControl(request.method,request.url,request.headers.get('origin'),request.headers.get('content-type'),body);
   const r=await fetch(new URL('/paper/automation',runner),{method:'POST',headers:{Origin:process.env.FRONTEND_CORE_ORIGIN??'http://trade-office.internal','Content-Type':'application/json'},body:JSON.stringify(command),signal:AbortSignal.timeout(15000),redirect:'error'});return new Response(r.body,{status:r.status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
  }catch{return Response.json({error:'Comando local inválido ou executor indisponível; consulte o estado antes de repetir.'},{status:400})}
 }
 if(api&&!['GET','HEAD'].includes(request.method))return Response.json({error:'Front-end observer is read-only; no order was sent.'},{status:405});
 const headers=new Headers(request.headers);headers.delete('host');headers.delete('cookie');headers.delete('authorization');
 try{const response=await fetch(destination,{method:request.method,headers,redirect:'manual',signal:AbortSignal.timeout(api?8000:30000),...(request.method!=='GET'&&request.method!=='HEAD'?{body:request.body}:{} )});const out=new Headers(response.headers);if(api){out.set('Cache-Control','no-store');out.delete('access-control-allow-origin')}return new Response(response.body,{status:response.status,headers:out});}
 catch{return Response.json({error:api?'Backend unavailable; no local fallback.':'Front-end unavailable.'},{status:503})}
}});
let closing=false;const stop=()=>{if(closing)return;closing=true;server.stop(true);child.kill('SIGTERM')};process.on('SIGTERM',stop);process.on('SIGINT',stop);
console.log(`frontend_observer_listening port=${port} execution_owner=backend`);
const code=await child.exited;server.stop(true);process.exit(closing?0:code||1);
