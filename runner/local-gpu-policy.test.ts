import {test,expect} from 'bun:test';
import {gpuLayersForFreeMemory} from './local-gpu-policy';
test('partial offload stays bounded and falls back to CPU under memory pressure',()=>{
 for(const n of [NaN,Infinity,-1,0,1024,2047])expect(gpuLayersForFreeMemory(n)).toBe(0);
 for(const n of [2048,4096,6000])expect(gpuLayersForFreeMemory(n)).toBe(4);
});
