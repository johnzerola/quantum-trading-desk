"""Standalone public observation worker; no private keys, broker or wallet imports."""
import sys,json,time,os,urllib.request,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'work/swing-libs'))
import pandas as pd,numpy as np
from swing_signals import generate_swing,ROLES,SECONDS
FEED=ROOT/'work/public-feed'

def write(name,value):
    temp=FEED/(name+'.tmp');temp.write_text(json.dumps(value,allow_nan=False),encoding='utf-8');os.replace(temp,FEED/name)

def public_frame(symbol,interval):
    if symbol not in ['BTCUSDT','ETHUSDT'] or interval not in SECONDS:raise ValueError('Unapproved public input')
    with urllib.request.urlopen(f'https://data-api.binance.vision/api/v3/klines?symbol={symbol}&interval={interval}&limit=1000',timeout=20) as response:raw=json.load(response)
    now=int(time.time()*1000);rows=[x for x in raw if x[6]<now]
    f=pd.DataFrame([[float(x[i]) for i in range(1,6)] for x in rows],columns=['open','high','low','close','volume'],index=pd.to_datetime([x[0] for x in rows],unit='ms',utc=True))
    if len(f)<800 or not np.isfinite(f.to_numpy()).all() or f.index.has_duplicates or not f.index.is_monotonic_increasing or not (np.diff(f.index.as_unit('ns').asi8)==SECONDS[interval]*1000000000).all():raise ValueError('Invalid/gapped public candles')
    if (f[['open','high','low','close']]<=0).any().any() or (f.volume<0).any() or (f.high<f[['open','close']].max(axis=1)).any() or (f.low>f[['open','close']].min(axis=1)).any():raise ValueError('Invalid OHLCV')
    return f,rows

def observe():
    signals=[]
    for symbol in ['BTCUSDT','ETHUSDT']:
        frames={tf:public_frame(symbol,tf)[0] for tf in ['15m','1h','4h']}
        for role,(tf,_) in ROLES.items():signals.append(generate_swing(frames[tf],frames['15m'],role,symbol,int(time.time()*1000)))
    write('swing-signals.json',{'mode':'SWING_DEMO_SIGNALS','at':int(time.time()*1000),'signals':signals,'liveOrders':False})

if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser();parser.add_argument('--loop',action='store_true');args=parser.parse_args()
    from runtime_lock import try_lock
    FEED.mkdir(parents=True,exist_ok=True);lock=open(FEED/'swing-observer.lock','a+b');lock.seek(0);lock.write(b'0');lock.flush();lock.seek(0)
    try:try_lock(lock)
    except OSError:raise SystemExit(0)
    while True:
        try:
            observe()
            review=FEED/'swing-review.json'
            if not review.exists() or time.time()-review.stat().st_mtime>=21600:
                from swing_review import main as review_swing
                review_swing()
        except Exception as exc:
            write('swing-observer-error.json',{'at':int(time.time()*1000),'error':str(exc)[:240]})
            if not args.loop:raise
        if not args.loop:break
        time.sleep(60)
