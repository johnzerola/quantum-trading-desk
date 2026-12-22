"""Compare fixed trend hypotheses across timeframes, net costs; no promotion."""
import sys,json,time,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path[:0]=[str(ROOT/'work/swing-libs'),str(ROOT/'runner'),str(ROOT/'work/engine-libs'),str(ROOT/'integrations/quantlab/quantlab_project')]
from swing_io import public_frame,write
clean=lambda x:x
from swing_signals import generate_swing,ROLES
from regime_research import replay
import numpy as np

def main():
    now=int(time.time()*1000);archive=ROOT.parent/'data/swing-review'/str(now);archive.mkdir(parents=True,exist_ok=False);results=[];signals=[]
    for symbol in ['BTCUSDT','ETHUSDT']:
        frames={}
        for tf in ['15m','1h','4h']:
            original,raw=public_frame(symbol,tf);frame=original.rename(columns=str.lower);frames[tf]=frame
            body=json.dumps(raw,separators=(',',':')).encode();(archive/(symbol+'-'+tf+'.json')).write_bytes(body)
            e20=frame.close.ewm(span=20,adjust=False).mean();e50=frame.close.ewm(span=50,adjust=False).mean();e200=frame.close.ewm(span=200,adjust=False).mean()
            side=np.where((e20>e50)&(frame.close>e200),1,np.where((e20<e50)&(frame.close<e200),-1,0))
            n=len(frame);cut=int(n*.7);finalStart=cut+30;heldBars=min(96,1440//{'15m':15,'1h':60,'4h':240}[tf])
            validation=replay(frame,side,np.full(n,2.),np.full(n,4.),int(n*.5)+30,cut,max_bars=heldBars,original_risk=True)
            final=[replay(frame,side,np.full(n,2.),np.full(n,4.),finalStart,n,m,max_bars=heldBars,original_risk=True) for m in [1,2,3]]
            costs=[]
            for r in final:
                fees=sum(e['feeIn']+e['feeOut'] for e in r['events']);costs.append({'trades':r['trades'],'netUsd':r['netUsd'],'feesUsd':fees,'grossAfterSlippageUsd':r['netUsd']+fees})
            results.append({'symbol':symbol,'timeframe':tf,'inputSha256':hashlib.sha256(body).hexdigest(),'validationNetUsd':validation['netUsd'],'validationTrades':validation['trades'],'costMultipliers':[1,2,3],'final':costs,
                            'finalFirstAt':int(frame.index[finalStart].timestamp()*1000),'finalLastAt':int(frame.index[-1].timestamp()*1000),'promotionAllowed':False})
        for role,(tf,_) in ROLES.items():signals.append(generate_swing(frames[tf],frames['15m'],role,symbol,int(time.time()*1000)))
    report={'at':int(time.time()*1000),'mode':'SWING_COMPARATIVE_RESEARCH','results':results,'liveOrders':False,'promotionAllowed':False,
            'limitations':['Fixed EMA trend hypothesis across timeframes; diagnostic, not the complete forward swing signal with 15m confirmation.','Each timeframe has a different lookback/window; absolute P&L is not a ranking on identical dates.','Closed OHLC replay, signal/time exit and conservative stop first; not real execution or future win-rate proof.','All results include both fees and slippage. No promotion from this report.']}
    (archive/'report.json').write_text(json.dumps(clean(report),indent=2),encoding='utf-8');write('swing-review.json',clean(report))
    write('swing-signals.json',clean({'at':int(time.time()*1000),'mode':'SWING_DEMO_SIGNALS','signals':signals,'liveOrders':False}))
    print(json.dumps({'results':len(results),'signals':len(signals),'readySignals':sum(s['entry'] for s in signals),'netResults':[{'symbol':r['symbol'],'tf':r['timeframe'],'net1x':r['final'][0]['netUsd']} for r in results],'archive':str(archive)}))
if __name__=='__main__':main()
