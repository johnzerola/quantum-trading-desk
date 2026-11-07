import { describe, it, expect } from 'vitest';
import { agentTradeSummary, tradingSeat, officeResult, officePosition } from '@/lib/office-state';
import type { Agent, Operation } from '@/lib/agents';
const agent:Agent={id:'exec',name:'Executor',role:'trade',emoji:'',status:'idle',task:'',hits:0,misses:0,pos:{x:50,y:90}};
const op:Operation={id:'1',symbol:'SOLUSDT',side:'LONG',status:'open',entry:100,quantity:2,agentId:'exec',simulated:false};
describe('Agent operation display',()=>{
 it('keeps the exposure indicator neutral for trading tasks without an open position',()=>{expect(officePosition(agentTradeSummary({...agent,status:'trading'},[],{}))).toBe('○ Sem posição');expect(officePosition(agentTradeSummary(agent,[op],{}))).toBe('● Posição aberta');});
 it('never invents an asset or P&L without a received operation',()=>expect(agentTradeSummary(agent,[],{})).toMatchObject({operating:false,symbol:null,pnl:null}));
 it('shows SOL and profit for an actual open SOL operation',()=>expect(agentTradeSummary(agent,[op],{SOLUSDT:110})).toMatchObject({operating:true,symbol:'SOLUSDT',pnl:20}));
 it('shows loss when SOL falls',()=>expect(agentTradeSummary(agent,[op],{SOLUSDT:90}).pnl).toBe(-20));
 it('does not invent a market price',()=>expect(agentTradeSummary(agent,[op],{}).pnl).toBeNull());
 it('keeps agents without any position neutral, even with a trading activity status',()=>{const summary=agentTradeSummary({...agent,status:'trading'},[],{});expect(summary.hasPosition).toBe(false);expect(officeResult(summary).kind).toBe('neutral');expect(summary.pnl).toBeNull();});
 it('does not mistake a closed operation for a current position',()=>{const summary=agentTradeSummary(agent,[{...op,status:'closed',exit:110}],{});expect(summary.hasPosition).toBe(false);expect(summary.closed).toBe(true);expect(summary.pnl).toBe(20);});
 it('keeps open positions distinct from absent positions when the market price is unavailable',()=>{const summary=agentTradeSummary(agent,[op],{});expect(summary.hasPosition).toBe(true);expect(officeResult(summary).kind).toBe('none');});
 it('assigns an operating agent to the upper-left trading computer chair',()=>expect(tradingSeat(0)).toEqual({x:10,y:17.6}));
 it('classifies LONG net profit and SHORT net loss from the same market price',()=>{expect(officeResult(agentTradeSummary(agent,[{...op,feeIn:1}],{SOLUSDT:110}))).toMatchObject({kind:'profit',text:'▲ Lucro +19.00 USDT líquido'});expect(officeResult(agentTradeSummary(agent,[{...op,side:'SHORT',feeIn:1}],{SOLUSDT:110}))).toMatchObject({kind:'loss',text:'▼ Prejuízo -21.00 USDT líquido'});});
 it('does not label unavailable marks as profit',()=>{expect(officeResult(agentTradeSummary(agent,[op],{})).kind).toBe('none');});
 it('neutralizes results rounded to zero and masks amounts without changing direction',()=>{expect(officeResult({...agentTradeSummary(agent,[op],{}),pnl:-.001}).kind).toBe('neutral');expect(officeResult({...agentTradeSummary(agent,[op],{}),pnl:20},true)).toEqual({kind:'profit',text:'▲ Lucro •••• líquido'});});
});