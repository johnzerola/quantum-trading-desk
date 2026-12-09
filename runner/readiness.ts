export function snapshotFresh(raw:any,maxAgeMs:number,now=Date.now(),field='at'){
 const value=raw?.[field],age=now-value;return Number.isFinite(value)&&age>=0&&age<=maxAgeMs;
}
export function readinessOf(checks:{name:string;ok:boolean;required:boolean}[]){
 return {ready:checks.every(c=>!c.required||c.ok),checks};
}
