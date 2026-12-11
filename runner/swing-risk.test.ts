import {test,expect} from 'bun:test';
import {swingRisk,diverseCandidates} from '../src/lib/swing-risk';
test('wide swing stop preserved with smaller notional and explicit cost budget',()=>{
 const r=swingRisk(8,16)!;expect(r.stopLossPct).toBe(8);expect(r.notional).toBeLessThan(3);expect(r.estimatedStopLossUsd).toBeCloseTo(.2);
 for(const stop of [NaN,0,11])expect(swingRisk(stop,2)).toBeNull();expect(swingRisk(8,21)).toBeNull();
});
test('diversity favors a different family and asset while retaining open seats',()=>{
 const m={a:{symbol:'BTC',family:'momentum',regime:'trend'},b:{symbol:'BTC',family:'momentum',regime:'trend'},c:{symbol:'ETH',family:'vwap',regime:'range'}};
 expect(diverseCandidates(['b','c'],m,['a'])).toEqual(['a','c','b']);
});
