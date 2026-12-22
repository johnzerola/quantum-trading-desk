import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'work/swing-libs'))
"""Closed 15m/1h/4h observations for experimental demo pilots; no wallet writes."""
import numpy as np
ROLES={'trend-long':('1h',1),'trend-short':('1h',-1),'breakout':('4h',1)}
SECONDS={'15m':900,'1h':3600,'4h':14400}

def generate_swing(frame,confirmation,role,symbol,now):
    tf,direction=ROLES[role];duration=SECONDS[tf];f=frame.rename(columns=str.lower);c=confirmation.rename(columns=str.lower)
    if len(f)<200 or len(c)<30:raise ValueError('Insufficient swing history')
    if any(f.index[i]<=f.index[i-1] for i in range(1,len(f))):raise ValueError('Unordered swing bars')
    close_at=int(f.index[-1].timestamp()*1000)+duration*1000
    confirm_at=int(c.index[-1].timestamp()*1000)+900000
    if not 0<=now-close_at<=duration*1000+120000 or not 0<=now-confirm_at<=1020000:raise ValueError('Open or stale swing candle')
    values=f[['open','high','low','close','volume']].to_numpy()
    if not np.isfinite(values).all() or (f.close<=0).any():raise ValueError('Invalid swing values')
    ema20=f.close.ewm(span=20,adjust=False).mean();ema50=f.close.ewm(span=50,adjust=False).mean();ema200=f.close.ewm(span=200,adjust=False).mean()
    previous=f.close.shift();tr=np.maximum(f.high-f.low,np.maximum(abs(f.high-previous),abs(f.low-previous)));atr=tr.ewm(alpha=1/14,adjust=False,min_periods=14).mean()
    price=float(f.close.iloc[-1]);stop=max(.5,2*float(atr.iloc[-1])/price*100);target=2*stop
    confirmed=(float(c.close.iloc[-1])-float(c.close.ewm(span=20,adjust=False).mean().iloc[-1]))*direction>0
    trend=(price-float(ema200.iloc[-1]))*direction>0 and (float(ema20.iloc[-1])-float(ema50.iloc[-1]))*direction>0
    volume=float(f.volume.iloc[-1])>=.8*float(f.volume.iloc[-21:-1].mean())
    breakout=role!='breakout' or price>float(f.high.iloc[-21:-1].max())
    # Same max original stop/target and $0.20 estimated loss ceiling, never clip a wide ATR stop.
    valid=.5<=stop<=5 and .9<=target<=15 and target>=3*.3
    notional=min(5,.2/((stop+.3)/100))
    reasons=[name for ok,name in [(confirmed,'15m confirmation'),(trend,'1h/4h trend'),(volume,'volume'),(breakout,'closed breakout'),(valid,'cost/risk bounds')] if not ok]
    return {'role':role,'symbol':symbol,'timeframe':tf,'barCloseAt':close_at,'reference':price,'side':direction,
            'entry':not reasons,'reason':', '.join(reasons) if reasons else 'Closed swing trend with 15m confirmation',
            'stopPct':stop,'targetPct':target,'notionalUsd':notional,'maxMinutes':1440,
            'policyVersion':'swing-closed-v1','experimental':True,'liveOrders':False}
