import type {Agent,AgentEvent,Operation} from './agents';
import type {RiskLimits} from './trading';
import {netPnlOf} from './trading';
import {operatorName} from './operator-profiles';
export type RunnerAccount={start:number;equity:number;cash:number;realized:number;realizedGross:number;unrealized:number;reserved:number;fees:number;recoveryAdjustmentUsd:number};
export type RunnerSnapshot={schemaVersion:1;mode:'PAPER_ONLY';at:number;cycleAt:number|null;automation:boolean;environment:string;operations:Operation[];agents:Agent[];events:AgentEvent[];account:RunnerAccount;limits:RiskLimits;marks:Record<string,number>;activeIds:string[];retiredIds:string[];recordedOperations:number;missingDetailedOperations:number;lastError:string|null};
export function validateRunnerSnapshot(raw:unknown,now=Date.now()):RunnerSnapshot{
 const r=raw as RunnerSnapshot;
 if(!r||r.schemaVersion!==1||r.mode!=='PAPER_ONLY'||!Number.isFinite(r.at)||r.at>now+5000||now-r.at>30000||!Number.isFinite(r.cycleAt)||now-Number(r.cycleAt)>120000||Number(r.cycleAt)>now+5000)throw Error('Estado do servidor ausente ou antigo.');
 if(!r.account||!['start','equity','cash','realized','realizedGross','unrealized','reserved','fees','recoveryAdjustmentUsd'].every(k=>Number.isFinite((r.account as any)[k]))||!Array.isArray(r.operations)||r.operations.length>20000||!Array.isArray(r.agents)||r.agents.length>200||!Array.isArray(r.events)||r.events.length>200||!Array.isArray(r.activeIds)||r.activeIds.length>5||!Array.isArray(r.retiredIds)||!r.marks||!r.limits)throw Error('Contrato financeiro inválido.');
 const ids=new Set<string>();for(const op of r.operations){
  if(!op||typeof op.id!=='string'||ids.has(op.id)||typeof op.agentId!=='string'||typeof op.symbol!=='string'||!['LONG','SHORT'].includes(op.side)||!['open','closed'].includes(op.status)||op.simulated!==true||op.executionOwner!=='backend'||!Number.isFinite(op.entry)||op.entry<=0||!Number.isFinite(op.quantity)||op.quantity<=0||op.status==='closed'&&(!Number.isFinite(op.exit)||Number(op.exit)<=0)||op.feeIn!==undefined&&!Number.isFinite(op.feeIn)||op.feeOut!==undefined&&!Number.isFinite(op.feeOut))throw Error('Operação remota inválida.');ids.add(op.id);
 }
 for(const a of r.agents)if(!a||typeof a.id!=='string'||typeof a.name!=='string'||typeof a.task!=='string'||!['idle','researching','analyzing','simulating','trading','meeting'].includes(a.status)||!a.pos||!Number.isFinite(a.pos.x)||!Number.isFinite(a.pos.y))throw Error('Agente remoto inválido.');
 for(const e of r.events)if(!e||typeof e.id!=='string'||typeof e.message!=='string'||!Number.isFinite(e.ts))throw Error('Evento remoto inválido.');
 return r;
}
export function runnerRoster(ids:string[],operations:Operation[],activeIds:string[],retiredIds:string[],checks:Record<string,{reason?:string}>,known:Agent[]):Agent[]{
 const names:Record<string,string>={bollinger_meanrev:'Bollinger · reversão',vwap_reversion:'VWAP · reversão',donchian_trend:'Donchian · tendência',ema_pullback:'EMA · pullback',momentum_volume:'Momentum e volume',orb_day:'Rompimento inicial'};
 return [...new Set(ids)].map((id,i)=>{
  const old=known.find(a=>a.id===id)??(id==='technical-execution-check'?{name:'Inspetor · teste técnico',emoji:'🧪',pos:{x:65,y:85}}:undefined);const quant=id.startsWith('quantlab-');const rest=id.split('-');const symbol=rest[1];const family=rest.slice(2).join('-');const closed=operations.filter(o=>o.agentId===id&&o.status==='closed');
  const open=operations.some(o=>o.agentId===id&&o.status==='open'),retired=retiredIds.includes(id),active=activeIds.includes(id);
  return {id,name:operatorName(id)??(quant?`${names[family]??family} · ${symbol.replace('USDT','')}`:old?.name??id.replace('pilot-v2-','Piloto ').replace(/-g(\d+)$/,' · geração $1')),role:retired?'Retirado por perdas':active?'Operador demo selecionado':'Reserva de estratégias',emoji:quant?'📊':old?.emoji??'🤖',
   status:open?'trading':active?'analyzing':'idle',task:id==='technical-execution-check'?'Teste técnico de execução; não é sinal, treinamento nem resultado de estratégia.':open?'Posição fictícia aberta; gerenciada pelo servidor.':retired?'Retirado; histórico preservado.':checks[id]?.reason??(active?'Aguardando sinal e risco.':'Na reserva; sem posição.'),hits:id==='technical-execution-check'?0:closed.filter(o=>(netPnlOf(o)??0)>0).length,misses:id==='technical-execution-check'?0:closed.filter(o=>(netPnlOf(o)??0)<0).length,
   pos:old?.pos??{x:active?75:65+(i%5)*5,y:active?25:85+(i%3)*4}};
 });
}
