"""Portable public 4h context collector; same features as native research worker."""
import json,os,time,urllib.request
from pathlib import Path
import truststore
from runtime_lock import try_lock
from technical_features import features

FEED=Path(os.environ.get('PUBLIC_FEED_DIR',Path(__file__).resolve().parents[1]/'work/public-feed'))

def collect():
    truststore.inject_into_ssl();reports=[]
    for symbol in ['BTCUSDT','ETHUSDT']:
        with urllib.request.urlopen('https://data-api.binance.vision/api/v3/klines?symbol='+symbol+'&interval=4h&limit=1000',timeout=20) as response:raw=json.load(response)
        closed=[r for r in raw if r[6]<time.time()*1000]
        frame=features([[r[0],*[float(r[i]) for i in range(1,6)]] for r in closed]);last=frame.iloc[-1]
        import math
        values={k:float(last[k]) for k in ['Close','ema20','ema50','ema200','rsi','adx','atrPct','volumeRatio','macd','macdSignal']}
        if not all(math.isfinite(x) for x in values.values()):raise ValueError('Invalid technical values')
        values['close']=values.pop('Close');values['at']=int(frame.index[-1].timestamp()*1000);values['ordersAllowed']=False
        reports.append({'symbol':symbol,'technical':values})
    out={'mode':'RESEARCH_ONLY','at':int(time.time()*1000),'reports':reports,'source':'public_closed_4h','ordersAllowed':False}
    p=FEED/'technical-context.json';tmp=p.with_suffix('.json.tmp');tmp.write_text(json.dumps(out,allow_nan=False),'utf-8');os.replace(tmp,p)

if __name__=='__main__':
    FEED.mkdir(parents=True,exist_ok=True)
    with (FEED/'technical-collector.lock').open('a+b') as lock:
        lock.write(b'0');lock.flush()
        try:try_lock(lock)
        except OSError:raise SystemExit(0)
        while True:
            try:collect();time.sleep(300)
            except Exception as exc:
                print(json.dumps({'component':'technical','error':str(exc)[:200]}),flush=True);time.sleep(30)
