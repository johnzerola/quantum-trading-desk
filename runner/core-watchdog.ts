/** Recover a stuck executor, never a normal wait for market data or an integrity failure. */
export function coreWatchdog(health:any,prior:number,now=Date.now()){
 if(health&&/Persistence|integrity|checksum/i.test(health.lastError??''))return {stuck:0,recover:false,blocked:true};
 const healthy=health&&Number.isFinite(health.lastRunAt)&&now>=health.lastRunAt&&now-health.lastRunAt<=120000;
 const stuck=healthy?0:prior+1;return {stuck,recover:stuck>=3,blocked:false};
}
