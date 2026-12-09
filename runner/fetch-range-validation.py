"""Public OHLC data, fixed historical range for diagnostic validation only."""
import json,time,urllib.request,math
from pathlib import Path
import truststore
truststore.inject_into_ssl();root=Path(__file__).resolve().parents[1]/'research-input';root.mkdir(exist_ok=True)
rows=[];end=int(time.time()*1000)
for _ in range(5):
    url=f'https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=5m&limit=1000&endTime={end}'
    with urllib.request.urlopen(url,timeout=20) as res:batch=json.load(res)
    rows=batch+rows;end=int(batch[0][0])-1
with urllib.request.urlopen('https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=4h&limit=1000',timeout=20) as res:raw=json.load(res)
from quant_engine import features
d=features([[x[0],*[float(x[i]) for i in range(1,6)]] for x in raw if x[6]<time.time()*1000])
context=[{'at':int(index.timestamp()*1000),'close':float(r.Close),**{k:float(r[k]) for k in ['ema20','ema50','ema200','rsi','adx','atrPct','volumeRatio']}} for index,r in d.iterrows() if all(math.isfinite(r[k]) for k in ['ema20','ema50','ema200','rsi','adx','atrPct','volumeRatio'])]
(root/'range-validation.json').write_text(json.dumps({'rows':[x for x in rows if x[6]<time.time()*1000],'context':context},allow_nan=False),'utf-8')
print('Velas públicas para pesquisa:',len(rows))
