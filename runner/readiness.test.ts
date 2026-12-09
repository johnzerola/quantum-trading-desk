import {test,expect} from 'bun:test';
import {snapshotFresh,readinessOf} from './readiness';
test('readiness rejects old, missing and future data; optional research does not stop primary',()=>{
 const now=1800000000000;
 expect(snapshotFresh({at:now-50},100,now)).toBe(true);
 for(const r of [{at:now+1},{at:now-101},{},null,{at:'1800000000000'}])expect(snapshotFresh(r,100,now)).toBe(false);
 expect(readinessOf([{name:'market',ok:false,required:true}]).ready).toBe(false);
 expect(readinessOf([{name:'research',ok:false,required:false}]).ready).toBe(true);
});
