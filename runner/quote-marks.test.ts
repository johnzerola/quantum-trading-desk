import {test,expect} from 'bun:test';
import {collectMarks} from './quote-marks';
test('one broken feed does not block other assets or return stale marks',async()=>{
 const r=await collectMarks(['BTCUSDT','ETHUSDT'],async s=>{if(s==='ETHUSDT')throw Error('stale');return 100});
 expect(r.marks).toEqual({BTCUSDT:100});expect(r.errors).toEqual({ETHUSDT:'stale'});
 expect((await collectMarks(['BTCUSDT'],async()=>NaN)).marks).toEqual({});
});
