"""Shared closed 4h feature calculations; no execution or optimizer dependencies."""
import numpy as np
import pandas as pd

def features(rows):
    d=pd.DataFrame(rows,columns=['time','Open','High','Low','Close','Volume'])
    d.index=pd.to_datetime(d.pop('time'),unit='ms',utc=True).astype('datetime64[ns, UTC]')
    if len(d)<800 or not d.index.is_monotonic_increasing or d.index.has_duplicates:
        raise ValueError('Insufficient or unordered data')
    if not np.isfinite(d.to_numpy()).all() or (d[['Open','High','Low','Close']]<=0).any().any() or (d.Volume<0).any():
        raise ValueError('Invalid prices/volume')
    if ((d.High<d[['Open','Close']].max(axis=1)) | (d.Low>d[['Open','Close']].min(axis=1))).any():
        raise ValueError('Invalid OHLC')
    if not (np.diff(d.index.asi8)==4*3600*1_000_000_000).all():
        raise ValueError('Missing 4h bars')
    c=d.Close;delta=c.diff();gain=delta.clip(lower=0).ewm(alpha=1/14,adjust=False).mean();loss=(-delta.clip(upper=0)).ewm(alpha=1/14,adjust=False).mean()
    d['rsi']=100-100/(1+gain/loss.replace(0,np.nan));d.loc[(loss==0)&(gain>0),'rsi']=100
    tr=pd.concat([d.High-d.Low,(d.High-c.shift()).abs(),(d.Low-c.shift()).abs()],axis=1).max(axis=1)
    d['atr']=tr.ewm(alpha=1/14,adjust=False).mean()
    up=d.High.diff();down=-d.Low.diff();plus=up.where((up>down)&(up>0),0).ewm(alpha=1/14,adjust=False).mean()/d.atr*100
    minus=down.where((down>up)&(down>0),0).ewm(alpha=1/14,adjust=False).mean()/d.atr*100
    d['adx']=((plus-minus).abs()/(plus+minus).replace(0,np.nan)*100).ewm(alpha=1/14,adjust=False).mean()
    for n in [20,50,200]:d[f'ema{n}']=c.ewm(span=n,adjust=False).mean()
    d['volumeRatio']=d.Volume/d.Volume.rolling(20).mean().replace(0,np.nan)
    d['macd']=c.ewm(span=12,adjust=False).mean()-c.ewm(span=26,adjust=False).mean()
    d['macdSignal']=d.macd.ewm(span=9,adjust=False).mean()
    d['atrPct']=d.atr/c*100
    return d

