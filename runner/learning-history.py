"""Append-only public closed-bar archive for the bounded paper learner."""
import json,math,os,sqlite3,time,urllib.request
from pathlib import Path
import truststore
truststore.inject_into_ssl()
ROOT=Path(__file__).resolve().parents[1]
DATA=Path(os.environ.get('TRADE_DATA_DIR',ROOT.parent/'data'))

def main():
    import sys
    sys.path.insert(0,str(ROOT/'work/engine-libs'))
    from technical_features import features
    DATA.mkdir(parents=True,exist_ok=True)
    db=sqlite3.connect(DATA/'learning-history.sqlite',timeout=15)
    db.execute('pragma journal_mode=WAL');db.execute('pragma synchronous=FULL')
    db.execute('create table if not exists bars(symbol text,time integer,open real,high real,low real,close real,volume real,primary key(symbol,time))')
    db.execute('create table if not exists contexts(symbol text,time integer,payload text,primary key(symbol,time))')
    end=int(time.time()*1000)//60000*60000
    row=db.execute("select max(time) from bars where symbol='BTCUSDT'").fetchone()[0]
    start=(row*1000+60000) if row is not None else end-21*86400000
    def get(query):
        with urllib.request.urlopen('https://data-api.binance.vision/api/v3/klines?'+query,timeout=15) as r:return json.load(r)
    requests=0
    while start<end and requests<40:
        rows=get(f'symbol=BTCUSDT&interval=1m&limit=1000&startTime={start}&endTime={end-1}')
        if not rows:break
        for r in rows:
            if r[6]>=end:continue
            v=[float(r[i]) for i in range(1,6)]
            if not all(math.isfinite(x) for x in v) or min(v[:4])<=0 or v[4]<0 or v[1]<max(v[0],v[3]) or v[2]>min(v[0],v[3]):raise ValueError('Invalid public OHLCV')
            record=('BTCUSDT',int(r[0])//1000,*v)
            old=db.execute('select open,high,low,close,volume from bars where symbol=? and time=?',record[:2]).fetchone()
            if old and tuple(v)!=old:raise ValueError('Immutable archived candle mismatch')
            db.execute('insert or ignore into bars values(?,?,?,?,?,?,?)',record)
        db.commit();start=int(rows[-1][0])+60000;requests+=1;time.sleep(.12)
    raw=get('symbol=BTCUSDT&interval=4h&limit=1000')
    closed=[r for r in raw if r[6]<end]
    frame=features([[r[0],*[float(r[i]) for i in range(1,6)]] for r in closed])
    fields=['ema20','ema50','ema200','adx','rsi','atrPct','volumeRatio']
    for index,r in frame.iterrows():
        if not all(math.isfinite(float(r[k])) for k in fields):continue
        at=int(index.timestamp()*1000)
        payload=json.dumps({'at':at,'close':float(r.Close),**{k:float(r[k]) for k in fields}},allow_nan=False,separators=(',',':'))
        # EMA warm-up depends on fetched history. Keep first-observed values immutable.
        db.execute('insert or ignore into contexts values(?,?,?)',('BTCUSDT',at,payload))
    db.commit()
    print(json.dumps({'closedBars':db.execute('select count(*) from bars').fetchone()[0],
                      'contexts':db.execute('select count(*) from contexts').fetchone()[0],
                      'requests':requests,'mode':'PUBLIC_HISTORY_ONLY'}))
    db.close()

if __name__=='__main__':main()
