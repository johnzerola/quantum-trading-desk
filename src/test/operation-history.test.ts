import { expect,it } from 'vitest';
import { paperBalances,realizedByAgent } from '@/lib/operation-history';
import type { Operation } from '@/lib/agents';
const base:Operation={id:'a',agentId:'exec',symbol:'BTCUSDT',side:'LONG',simulated:true,status:'closed',entry:100,exit:110,quantity:1,closedAt:1,feeIn:1,feeOut:1};
it('preserves chronological paper impact after gains and losses',()=>{const balances=paperBalances([{...base,id:'b',exit:90,closedAt:2},base]);expect(balances['a']).toEqual({before:10000,after:10008,impactPct:0.08});expect(balances['b']?.before).toBe(10008);expect(balances['b']?.after).toBe(9996);});
it('ignores backend trades in virtual balance',()=>expect(paperBalances([{...base,simulated:false}])).toEqual({}));
it('unavailable closed prices flag partial accumulated results',()=>{const {exit:_exit,...missing}=base;expect(realizedByAgent([missing],'exec')).toMatchObject({net:0,unavailable:1});});