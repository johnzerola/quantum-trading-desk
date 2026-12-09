import {test,expect} from 'bun:test';import {coreWatchdog} from './core-watchdog';
test('watchdog recovers after repeated absent cycles and leaves normal waiting and integrity alone',()=>{
 const now=1800000000000;expect(coreWatchdog({lastRunAt:now,lastError:'No quote'},2,now).recover).toBe(false);
 expect(coreWatchdog(null,2,now).recover).toBe(true);
 expect(coreWatchdog({lastRunAt:now-300000},2,now).recover).toBe(true);
 expect(coreWatchdog({lastError:'SQLite integrity failure'},9,now)).toEqual({stuck:0,recover:false,blocked:true});
});
