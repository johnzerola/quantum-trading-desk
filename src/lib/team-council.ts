/** Deterministic evidence sharing; not simulated LLM conversations or strategy promotion. */
import type {Operation} from './agents';
import {netPnlOf} from './trading';
export interface TeamState {retired:Record<string,{at:number;losses:number}>;messages:{at:number;agentId:string;kind:string;text:string}[];lastReportAt:number}
export const newTeam=():TeamState=>({retired:{},messages:[],lastReportAt:0});
export function council(ops:Operation[],ids:string[],previous:TeamState,now:number){
 const state:TeamState={...previous,retired:{...previous.retired},messages:[...previous.messages]};
 const scores=ids.map(id=>{const trades=ops.filter(o=>o.simulated&&o.status==='closed'&&o.agentId===id).sort((a,b)=>(a.closedAt??0)-(b.closedAt??0));
  let streak=0;for(const t of trades)streak=(netPnlOf(t)??0)<0?streak+1:0;
  const recent=trades.slice(-30),pnl=recent.map(t=>netPnlOf(t)??0),gains=pnl.filter(x=>x>0).reduce((a,b)=>a+b,0),losses=-pnl.filter(x=>x<0).reduce((a,b)=>a+b,0);
  if(streak>=3&&!state.retired[id]){state.retired[id]={at:now,losses:streak};state.messages.push({at:now,agentId:id,kind:'withdrawn',text:`Retirado após ${streak} perdas líquidas consecutivas; posições abertas continuam gerenciadas.`});}
  return {agentId:id,closed:trades.length,recentNet:pnl.reduce((a,b)=>a+b,0),sample:recent.length,lossStreak:streak,profitFactor:losses?gains/losses:null,retired:Boolean(state.retired[id]),strategyId:trades.at(-1)?.strategyId};
 });
 const available=scores.filter(s=>!s.retired),active=available.slice(0,5).map(s=>s.agentId),reserve=available.slice(5).map(s=>s.agentId);
 const leaders=scores.filter(s=>!s.retired&&s.sample>=20&&s.recentNet>0&&s.profitFactor!==null&&s.profitFactor>=1.2).sort((a,b)=>b.recentNet-a.recentNet);
 if(now-state.lastReportAt>=300000){state.lastReportAt=now;state.messages.push({at:now,agentId:'council',kind:'research_brief',text:leaders.length?`Compartilhar hipótese de ${leaders[0].agentId}/${leaders[0].strategyId}; exige treino/holdout/custos e forward antes de substituição.`:'Nenhuma estratégia com evidência mínima suficiente para compartilhar como vencedora. Pesquisar candidatas; não copiar o maior acerto por amostra pequena.'});}
 state.messages=state.messages.slice(-200);
 return {state,scores,active,reserve,leaders,candidates:leaders.map(s=>({sourceAgent:s.agentId,strategyId:s.strategyId,status:'requires_validation',promotionAllowed:false})),mode:'DETERMINISTIC_RESEARCH_ONLY'};
}
