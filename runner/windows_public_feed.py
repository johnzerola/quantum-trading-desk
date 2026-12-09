"""Public HTTPS only; validates TLS using existing Windows trust. Atomic read-only feed for Docker."""
import json,time,os,urllib.request,hashlib
from runtime_lock import try_lock
from pathlib import Path
import truststore
truststore.inject_into_ssl()
root=Path(os.environ.get('PUBLIC_FEED_DIR',Path(__file__).resolve().parents[1]/'work/public-feed'));root.mkdir(parents=True,exist_ok=True)
def write(name,data):
 if 'data' in data:
  payload=json.dumps(data['data'],separators=(',',':'));data['payload']=payload;data['sha256']=hashlib.sha256(payload.encode()).hexdigest()
 target=root/name;temp=root/(name+'.tmp')
 temp.write_text(json.dumps(data),encoding='utf-8');os.replace(temp,target)
def get(url):
 with urllib.request.urlopen(url,timeout=8) as r:return json.load(r)
with (root/'collector.lock').open('a+b') as lock:
 lock.write(b'0');lock.flush();lock.seek(0)
 try:try_lock(lock)
 except OSError:raise SystemExit('Collector already running')
 last_candles={symbol:0 for symbol in ['BTCUSDT','ETHUSDT']}
 while True:
  try:
   for symbol in ['BTCUSDT','ETHUSDT']:
    data=get('https://data-api.binance.vision/api/v3/ticker/price?symbol='+symbol)
    if data.get('symbol')!=symbol or not 0<float(data['price'])<1e10:raise ValueError('Invalid public price')
    write('price-'+symbol+'.json',{'observedAt':time.time()*1000,'source':'binance_public_https_windows_trust','data':data})
    if time.time()-last_candles[symbol]>=45:
     rows=get('https://data-api.binance.vision/api/v3/klines?symbol='+symbol+'&interval=1m&limit=1000')
     write('candles-'+symbol+'.json',{'observedAt':time.time()*1000,'source':'binance_public_https_windows_trust','data':rows});last_candles[symbol]=time.time()
   write('status.json',{'at':time.time(),'state':'ok','symbols':['BTCUSDT','ETHUSDT']})
  except Exception as e:write('status.json',{'at':time.time(),'state':'error','error':type(e).__name__})
  time.sleep(4)
