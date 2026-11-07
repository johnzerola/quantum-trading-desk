import { describe, expect, it } from 'vitest';
import { STATUS_ROOM, walkingRoute, operationPnl, type Operation } from '@/lib/agents';
import { estimateParams } from '@/lib/montecarlo';
describe('Office rules',()=>{
  it('sends idle agents to the rest area',()=>expect(STATUS_ROOM.idle).toBe('lounge'));
  it('walks through doors and the corridor between rooms',()=>expect(walkingRoute({x:20,y:25},{x:75,y:70})).toEqual([{x:20,y:26},{x:50,y:26},{x:50,y:74},{x:75,y:74},{x:75,y:70}]));
  const op:Operation={id:'test',symbol:'BTCUSDT',side:'LONG',entry:100,quantity:2,status:'open',agentId:'exec',simulated:true};
  it('reports a positive result for a rising long',()=>expect(operationPnl(op,110)).toBe(20));
  it('reports a loss for a rising short',()=>expect(operationPnl({...op,side:'SHORT'},110)).toBe(-20));
  it('uses the actual exit price for closed operations',()=>expect(operationPnl({...op,status:'closed',exit:90},110)).toBe(-20));
  it('rejects empty price history instead of showing invalid simulation results',()=>expect(()=>estimateParams([])).toThrow());
});