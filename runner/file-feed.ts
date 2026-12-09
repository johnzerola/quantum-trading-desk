/** Optional public, timestamped OS-validated feed. No credentials or arbitrary paths. */
export function installFileFeed(){
 const directory=process.env.PUBLIC_FEED_DIR;if(!directory)return;
 const original=globalThis.fetch;
 globalThis.fetch=(async(input:unknown,init?:RequestInit)=>{
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:(input as Request).url);
  if(url.origin!=='https://data-api.binance.vision')return original(input as string,init);
  const symbol=url.searchParams.get('symbol');if(!symbol||!/^[A-Z0-9]{5,20}$/.test(symbol))throw Error('Unsupported public symbol');
  const interval=url.searchParams.get('interval');const price=url.pathname==='/api/v3/ticker/price';
  if(!price&&(url.pathname!=='/api/v3/klines'||interval!=='1m'))throw Error('Unsupported file-feed endpoint');
  const path=`${directory}/${price?'price':'candles'}-${symbol}.json`;
  let value:any;let failure:unknown;
  for(let attempt=0;attempt<3;attempt++){
   try{const content=await Bun.file(path).text();value=JSON.parse(content);failure=null;break;}
   catch(error){failure=error;await Bun.sleep(20);}
  }
  if(failure||!value)throw Error('Public feed snapshot unavailable; refusing fill');
  if(value.payload!==undefined){if(typeof value.payload!=='string'||new Bun.CryptoHasher('sha256').update(value.payload).digest('hex')!==value.sha256)throw Error('Public feed checksum mismatch');value.data=JSON.parse(value.payload);}
  const age=Date.now()-value.observedAt;
  if(!Number.isFinite(age)||age<0||age>(price?15000:120000))throw Error('Public feed stale; refusing simulated fill');
  if(value.source!=='binance_public_https_windows_trust')throw Error('Unexpected public feed provenance');
  return Response.json(value.data);
 }) as typeof fetch;
}
