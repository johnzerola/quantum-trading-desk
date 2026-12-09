/** Entry veto only; never authorizes an order, reactivates agents or blocks position exits. */
export function technicalEntryGate(raw:unknown,symbol:string,side:'LONG'|'SHORT',targetPct:number,
 feePct:number,slippagePct:number,now=Date.now(),regime:'trend'|'range'='trend'){
 const r=raw as any;const reasons:string[]=[];
 if(!r||r.mode!=='RESEARCH_ONLY'||!Number.isFinite(r.at)||now<r.at||now-r.at>8*3600_000||!Array.isArray(r.reports))
  return {ok:false,reasons:['Análise quantitativa ausente ou antiga.']};
 const a=r.reports.find((x:any)=>x.symbol===symbol),t=a?.technical;
 if(!t||![t.at,t.close,t.ema20,t.ema50,t.ema200,t.adx,t.atrPct,t.volumeRatio].every(Number.isFinite)
  ||t.at+4*3600_000>now||now-(t.at+4*3600_000)>8*3600_000)
  return {ok:false,reasons:['Vela 4h sem fechamento válido ou antiga.']};
 if(![targetPct,feePct,slippagePct].every(Number.isFinite)||targetPct<=0||feePct<0||slippagePct<0)
  reasons.push('Custos ou alvo inválidos.');
 if(regime==='range'){
  if(t.adx>=20)reasons.push('Reversão lateral bloqueada: ADX indica tendência.');
  if(!Number.isFinite(t.rsi)||t.rsi<30||t.rsi>70)reasons.push('Reversão lateral bloqueada: RSI 4h extremo.');
  if(t.volumeRatio<.5)reasons.push('Reversão: volume 4h abaixo de 50% da média.');
 }else{
  if(t.adx<20)reasons.push('Tendência fraca (ADX abaixo de 20).');
  if(t.volumeRatio<.8)reasons.push('Volume abaixo de 80% da média.');
 }
 if(t.atrPct<.15||t.atrPct>5)reasons.push('Volatilidade fora da faixa de pesquisa.');
 if(regime==='trend'&&side==='LONG'&&!(t.close>t.ema200&&t.ema20>t.ema50))reasons.push('Compra contra a tendência 4h.');
 if(regime==='trend'&&side==='SHORT'&&!(t.close<t.ema200&&t.ema20<t.ema50))reasons.push('Venda contra a tendência 4h.');
 if(targetPct+1e-12<3*(2*feePct+2*slippagePct))reasons.push('Alvo pequeno diante do custo de ida e volta.');
 return {ok:reasons.length===0,reasons};
}
