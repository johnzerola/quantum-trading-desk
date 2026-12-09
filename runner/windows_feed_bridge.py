"""Local Docker fallback: mirror only explicitly selected, fresh public Windows snapshots.
No secrets, wallet files, TLS exceptions, remote URLs or fresh timestamps fabricated.
"""
import hashlib,json,os,time,threading
from pathlib import Path
from runtime_lock import try_lock
import quantlab_bridge as quantlab
FILES={**{f'price-{s}.json':('observedAt',15) for s in ['BTCUSDT','ETHUSDT']},
 **{f'candles-{s}.json':('observedAt',120) for s in ['BTCUSDT','ETHUSDT']},
 'technical-context.json':('at',1200),'quantlab-signals.json':('at',180),'quantlab-report.json':('at',86400),
 'quantlab-knowledge.json':('at',86400),'book-BTCUSDT.json':('observedAt',120),'news.json':('observedAt',900)}

def validated_snapshot(raw,name,now):
 if name not in FILES:raise ValueError('Snapshot not allowed')
 if len(raw)>8_000_000:raise ValueError('Snapshot too large')
 d=json.loads(raw);field,maxage=FILES[name];at=d.get(field)
 if not isinstance(at,(int,float)) or isinstance(at,bool) or not 0<=now-at<=maxage*1000:raise ValueError('Stale, future or invalid snapshot')
 if name.startswith(('price-','candles-')) or name.startswith('book-'):
  if d.get('source')!='binance_public_https_windows_trust':raise ValueError('Unexpected quote source')
  if name.startswith('book-') and isinstance(d.get('data'),dict):payload=d['data']
  else:
   if not isinstance(d.get('payload'),str) or hashlib.sha256(d['payload'].encode()).hexdigest()!=d.get('sha256'):raise ValueError('Snapshot checksum invalid')
   payload=json.loads(d['payload'])
  if name.startswith('price-'):
   symbol=name[len('price-'):-5]
   if payload.get('symbol')!=symbol or not 0<float(payload.get('price',0))<1e10:raise ValueError('Invalid symbol/price')
 elif name=='quantlab-signals.json':
  if d.get('mode')!='PAPER_CANDIDATE_SIGNALS' or d.get('liveOrders') is not False or not isinstance(d.get('signals'),list):raise ValueError('Invalid candidate feed')
 elif name=='technical-context.json' and d.get('mode')!='RESEARCH_ONLY':raise ValueError('Unexpected technical mode')
 d['transport']='LOCAL_WINDOWS_VALIDATED_PUBLIC_RELAY';d['relayedAt']=now
 return d

def run():
 source=Path(os.environ['WINDOWS_PUBLIC_FEED_DIR']);target=quantlab.FEED
 if source.resolve()==target.resolve():raise ValueError('Source and destination must differ')
 target.mkdir(parents=True,exist_ok=True)
 with (target/'windows-public-relay.lock').open('a+b') as lock:
  lock.write(b'0');lock.flush()
  try:try_lock(lock)
  except OSError:return
  s=quantlab.store_open();s.db.close();threading.Thread(target=quantlab.serve,daemon=True).start()
  while True:
   errors={};copied=[];now=int(time.time()*1000)
   for name in FILES:
    try:
     value=validated_snapshot((source/name).read_bytes(),name,now)
     if name=='quantlab-report.json':value['mainWallet']=quantlab.import_main_summary();value['relayNote']='Research calculated by Windows QuantLab; this Docker only relays the report and signals.'
     quantlab.write(name,value);copied.append(name)
    except Exception as exc:errors[name]=str(exc)[:160]
   quantlab.write('windows-relay-status.json',{'at':now,'mode':'LOCAL_WINDOWS_VALIDATED_PUBLIC_RELAY','copied':copied,'errors':errors,'standaloneDocker':False})
   time.sleep(5)

if __name__=='__main__':run()
