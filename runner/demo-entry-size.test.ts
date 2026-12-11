import {test,expect} from 'bun:test';
import {DEMO_ENTRY_USD,demoEntryNotional} from '../src/lib/demo-entry-size';
test('new demo entries use five dollars without inflating risk-reduced proposals',()=>{
 expect(DEMO_ENTRY_USD).toBe(5);expect(demoEntryNotional(20)).toBe(5);expect(demoEntryNotional(5)).toBe(5);expect(demoEntryNotional(2.4)).toBe(2.4);expect(demoEntryNotional(.5)).toBe(.5);
 for(const n of [0,-1,NaN,Infinity])expect(demoEntryNotional(n)).toBe(0);
});
