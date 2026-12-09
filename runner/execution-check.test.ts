import {test,expect} from 'bun:test';
import {executionCheck} from './execution-check';
import {DEFAULT_LIMITS,closePaper,netPnlOf} from '../src/lib/trading';
import {botExit} from '../src/lib/paper-bot';
const now=1800000000000;
const make=()=>executionCheck([],50000,10000,0,DEFAULT_LIMITS,now,'proof');
test('technical buy uses twenty fictitious dollars and closes with costs after one minute',()=>{
 const op=make();expect(op.simulated).toBe(true);expect(op.entryMarket).toBe(50000);
 expect(op.quantity*op.entry).toBeCloseTo(20);expect(botExit(op,50000,now+60001)).toBeTruthy();
 const closed={...op,...closePaper(op,50000),status:'closed' as const,closedAt:now+60001};
 expect(netPnlOf(closed)).toBeLessThan(0);expect(closed.feeOut).toBeGreaterThan(0);
});
test('rejects missing real quote, repeated test, kill switch and exhausted risk',()=>{
 expect(()=>executionCheck([],NaN,10000,0,DEFAULT_LIMITS,now,'x')).toThrow();
 expect(()=>executionCheck([make()],50000,10000,0,DEFAULT_LIMITS,now,'x')).toThrow();
 expect(()=>executionCheck([],50000,10000,0,{...DEFAULT_LIMITS,killSwitch:true},now,'x')).toThrow();
 expect(()=>executionCheck([],50000,10000,-3,DEFAULT_LIMITS,now,'x')).toThrow();
});
