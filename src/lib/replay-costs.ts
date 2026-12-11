/** Net barriers use the same entry/exit fees and exit slippage as netPnlOf. */
export const REPLAY_VERSION='paper-replay-net-v4-usd5-flex';
export function replayExitLevels(entry:number,side:'LONG'|'SHORT',stopPct:number,targetPct:number,feePct:number,slippagePct:number){
 const s=side==='LONG'?1:-1,f=feePct/100,l=slippagePct/100;
 if(![entry,stopPct,targetPct,f,l].every(Number.isFinite)||entry<=0||Math.min(stopPct,targetPct)<=0||f<0||f>=.1||l<0||l>=.1)throw Error('Invalid replay costs');
 const barrier=(r:number)=>entry*(s+f+r)/(s-f)/(1-s*l);
 return {stop:barrier(-stopPct/100),target:barrier(targetPct/100)};
}
