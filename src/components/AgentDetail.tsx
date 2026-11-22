import { useState } from 'react';
import { Send, Network, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { STATUS_LABEL, type Agent } from '@/lib/agents';
import { useAgentsCtx } from './AgentsProvider';
import { usePrefs } from './PrefsProvider';
import { AgentTradeControls } from './AgentTradeControls';
import { AgentStrategyChart } from './AgentStrategyChart';
export function AgentDetail({agent}: {agent:Agent}) {
  const { symbol } = usePrefs();
  const {agents,delegate,connected}=useAgentsCtx();
  const [to,setTo]=useState('web');const [task,setTask]=useState('');const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
  const submit=async(e:React.FormEvent)=>{e.preventDefault();if(!task.trim()||!to||to===agent.id)return;setBusy(true);setMessage('');try{await delegate(agent.id,to,`[Contexto ${symbol}] ${task.trim()}`);setTask('');setMessage(connected==='live'?'Tarefa enviada':'Delegação demonstrada');}catch(e){setMessage(e instanceof Error?e.message:'Falha ao enviar tarefa');}finally{setBusy(false)}};
  return <section className="panel p-4"><p className="panel-title mb-3">Agente selecionado</p><div className="flex items-center gap-3"><span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-2xl">{agent.emoji}</span><div><h2 className="font-semibold">{agent.name}</h2><p className="text-xs text-muted-foreground">{agent.role}</p></div></div>
    <div className="my-4 flex items-center justify-between text-xs"><span className="rounded-full bg-primary/15 px-2.5 py-0.5 font-semibold text-primary">{STATUS_LABEL[agent.status]}</span><span className="tabular font-semibold"><span className="text-bull">{agent.hits} acertos</span> · <span className="text-bear">{agent.misses} erros</span></span></div><p className="break-words text-sm text-muted-foreground">{agent.task}</p>{agent.parentId&&<p className="mt-2 flex items-center gap-1 text-xs text-info"><Network className="size-3"/>{agents.find(a=>a.id===agent.parentId)?.name}<ArrowRight className="size-3"/>{agent.name}</p>}
    <AgentTradeControls agentId={agent.id} />
    <AgentStrategyChart agentId={agent.id} />
    <form onSubmit={submit} className="mt-4 space-y-2"><label className="block text-xs text-muted-foreground" htmlFor="delegate-to">Delegar para</label><select id="delegate-to" value={to===agent.id?'':to} onChange={e=>setTo(e.target.value)} className="h-10 w-full rounded-xl border bg-background px-3 text-sm"><option value="">Selecionar agente</option>{agents.filter(a=>a.id!==agent.id).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><div className="flex gap-2"><input aria-label="Tarefa a delegar" value={task} onChange={e=>setTask(e.target.value)} placeholder="Pesquisar fluxo de ETFs de BTC" className="h-10 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm" maxLength={500}/><Button type="submit" size="icon" className="size-10 rounded-xl" disabled={busy||!task.trim()||!to||to===agent.id} aria-label="Enviar tarefa" title="Enviar tarefa"><Send/></Button></div>{message&&<p role="status" className="text-xs text-info">{message}</p>}</form>
  </section>;
}
