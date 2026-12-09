/** Public-book cost estimate. Diagnostic only: never fills or changes a wallet. */
export function estimateBook(raw:unknown, notional=20, feePct=.1, now=Date.now()) {
 const r=raw as any;
 if(!Number.isFinite(notional)||notional<=0||!Number.isFinite(feePct)||feePct<0)throw Error('Invalid order size/cost');
 if(r?.source!=='binance_public_https_windows_trust'||r.symbol!=='BTCUSDT'||!Number.isFinite(r.observedAt)||now-r.observedAt>15000||now<r.observedAt)throw Error('Stale or unknown book');
 const levels=(v:unknown)=>{
  if(!Array.isArray(v)||!v.length||v.length>100)throw Error('Invalid levels');
  return v.map(x=>{if(!Array.isArray(x)||x.length!==2)throw Error('Invalid level');const p=Number(x[0]),q=Number(x[1]);if(!Number.isFinite(p)||!Number.isFinite(q)||p<=0||q<=0)throw Error('Invalid price/quantity');return [p,q]});
 };
 const asks=levels(r.data?.asks),bids=levels(r.data?.bids);
 if(asks.some((x,i)=>i>0&&x[0]<=asks[i-1][0])||bids.some((x,i)=>i>0&&x[0]>=bids[i-1][0])||bids[0][0]>=asks[0][0])throw Error('Unordered or crossed book');
 let budget=notional,quantity=0;
 for(const [p,q] of asks){const spent=Math.min(budget,p*q);quantity+=spent/p;budget-=spent;if(budget<1e-9)break}
 if(budget>1e-8)throw Error('Insufficient ask depth');
 let remaining=quantity,proceeds=0;
 for(const [p,q] of bids){const amount=Math.min(remaining,q);proceeds+=amount*p;remaining-=amount;if(remaining<1e-12)break}
 if(remaining>1e-12)throw Error('Insufficient bid depth');
 const fees=(notional+proceeds)*feePct/100;
 return {mode:'SHADOW_COST_ONLY',symbol:r.symbol,observedAt:r.observedAt,notionalUsd:notional,
  bid:bids[0][0],ask:asks[0][0],spreadBps:(asks[0][0]-bids[0][0])/((asks[0][0]+bids[0][0])/2)*10000,
  buyVwap:notional/quantity,sellVwap:proceeds/quantity,feesUsd:fees,roundTripCostUsd:notional-proceeds+fees,
  ordersAllowed:false,limitations:'Snapshot estático de 20 níveis; sem latência, fila ou garantia de execução.'};
}
