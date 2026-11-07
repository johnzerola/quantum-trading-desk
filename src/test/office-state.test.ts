import { describe, it, expect } from 'vitest';
import { agentTradeSummary, tradingSeat } from '@/lib/office-state';
import type { Agent, Operation } from '@/lib/agents';
const agent:Agent={id:'exec',name:'Executor',role:'trade',emoji:'',status:'idle',task:'',hits:0,misses:0,pos:{x:50,y:90}};
const op:Operation={id:'1',symbol:'SOLUSDT',side:'LONG',status:'open',entry:100,quantity:2,agentId:'exec',simulated:false};
describe('Agent operation display',()=>{
 it('never invents an asset or P&L without a received operation',()=>expect(agentTradeSummary(agent,[],{})).toMatchObject({operating:false,symbol:null,pnl:null}));
 it('shows SOL and profit for an actual open SOL operation',()=>expect(agentTradeSummary(agent,[op],{SOLUSDT:110})).toMatchObject({operating:true,symbol:'SOLUSDT',pnl:20}));
 it('shows loss when SOL falls',()=>expect(agentTradeSummary(agent,[op],{SOLUSDT:90}).pnl).toBe(-20));
 it('does not invent a market price',()=>expect(agentTradeSummary(agent,[op],{}).pnl).toBeNull());
 it('assigns an operating agent to the upper-left trading computer chair',()=>expect(tradingSeat(0)).toEqual({x:10,y:17.6}));
});