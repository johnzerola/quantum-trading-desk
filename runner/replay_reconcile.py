"""Independent event planner + vectorbt accounting; no broker, no wallet access."""
import sys,json,math,time,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path[:0]=[str(ROOT/'work/engine-libs'),str(ROOT/'runner'),str(ROOT/'integrations/quantlab/quantlab_project')]
import numpy as np
import pandas as pd
from regime_research import replay
from replay_contract import VERSION
from research_metrics import fit_return_context

def independent_plan(frame,side,stop_atr,target_atr,start,end,mult=1,max_bars=30,original_risk=False,allow_entry=None):
    # Independently computed Wilder ATR and net P&L barrier inversion.
    prior=np.roll(frame.close.to_numpy(),1);prior[0]=np.nan
    tr=np.nanmax(np.vstack([frame.high-frame.low,abs(frame.high-prior),abs(frame.low-prior)]),axis=0)
    volatility=pd.Series(tr).ewm(alpha=1/14,adjust=False,min_periods=14).mean().to_numpy()
    plan=[];holding=None
    def record(p,bar,raw,reason):
        plan.append({'entryBar':p['bar'],'exitBar':bar,'side':p['side'],'entryRaw':p['raw'],'exitRaw':raw,'quantity':p['quantity'],'reason':reason})
    for i in range(start,end):
        o,h,l,c=[float(frame.iloc[i][k]) for k in ['open','high','low','close']]
        exited=False
        if holding:
            p=holding;s=p['side'];raw=None
            if int(side[i-1])!=s or i-p['bar']>=max_bars:raw=o
            elif (o-p['stop'])*s<=0:raw=o
            elif (l<=p['stop'] if s==1 else h>=p['stop']):raw=p['stop']
            elif (h>=p['target'] if s==1 else l<=p['target']):raw=p['target']
            if raw is not None:record(p,i,raw,'exit');holding=None;exited=True
        if holding is None and not exited and side[i-1] in (-1,1) and (allow_entry is None or allow_entry(i,int(side[i-1]))):
            sl=100*stop_atr[i-1]*volatility[i-1]/frame.close.iloc[i-1];tp=100*target_atr[i-1]*volatility[i-1]/frame.close.iloc[i-1]
            if not math.isfinite(tp):tp=max(.9,min(20,2*sl))
            if not .15<=sl<=10 or not .9<=tp<=20 or (original_risk and (sl>5 or tp>15)):continue
            s=int(side[i-1]);entry=o*(1+s*.0005*mult);notional=min(5,.2/((sl+.3)/100))
            if notional<5:continue
            q=notional/entry
            # Solve net P&L equation directly, without importing the primary level function.
            fee=.001*mult;slip=.0005*mult
            def barrier(r):return (s*entry+entry*fee+r*entry)/(s-fee)/(1-s*slip)
            holding={'bar':i,'side':s,'raw':o,'quantity':q,'stop':barrier(-sl/100),'target':barrier(tp/100)}
            p=holding;raw=p['stop'] if (l<=p['stop'] if s==1 else h>=p['stop']) else p['target'] if (h>=p['target'] if s==1 else l<=p['target']) else None
            if raw is not None:record(p,i,raw,'entry_exit');holding=None
    if holding:record(holding,end-1,float(frame.close.iloc[end-1]),'window_close')
    return plan

def reconcile(frame,side,sa,ta,start,end,mult=1,max_bars=30,original_risk=False,allow_entry=None):
    import vectorbt as vbt
    primary=replay(frame,side,sa,ta,start,end,mult,allow_entry,max_bars,original_risk)
    plan=independent_plan(frame,side,sa,ta,start,end,mult,max_bars,original_risk,allow_entry)
    prices=[];orders=[]
    for e in plan:
        prices.extend([e['entryRaw'],e['exitRaw']]);orders.extend([e['side']*e['quantity'],-e['side']*e['quantity']])
    if prices:
        pf=vbt.Portfolio.from_orders(pd.Series(prices),size=np.array(orders),price=np.array(prices),fees=.001*mult,slippage=.0005*mult,init_cash=10000.,direction='both',size_type='amount',log=True)
        records=pf.trades.records;pnls=records['pnl'].tolist();order_count=len(pf.orders.records)
    else:pnls=[];order_count=0
    differences=[]
    if len(primary['events'])!=len(plan):differences.append('trade_count')
    if order_count!=2*len(plan):differences.append('order_count_or_rejection')
    for j,(a,b) in enumerate(zip(primary['events'],plan)):
        if any(a[k]!=b[k] for k in ['entryBar','exitBar','side']):differences.append(f'trade_{j}_timing_side')
        if abs(a['quantity']-b['quantity'])>1e-10:differences.append(f'trade_{j}_quantity')
    for j,(a,b) in enumerate(zip(primary['pnls'],pnls)):
        if abs(a-b)>1e-8:differences.append(f'trade_{j}_pnl')
    if len(pnls)!=len(plan):differences.append('vectorbt_closed_trade_count')
    delta=sum(pnls)-primary['netUsd']
    if abs(delta)>1e-8:differences.append('net_pnl')
    return {'status':'MATCH' if not differences else 'MISMATCH','primaryVersion':VERSION,'independentEngine':'vectorbt '+vbt.__version__,'trades':len(plan),'primaryNetUsd':primary['netUsd'],'vectorbtNetUsd':sum(pnls),'differenceUsd':delta,'toleranceUsd':1e-8,'differences':differences,
            'scope':'Independent OHLC event planning and vectorbt fill/accounting. Signals are frozen shared inputs; does not validate their predictive quality.'}

def main():
    from quantlab_bridge import public_frame
    from quantlab.strategies import REGISTRY
    folder=ROOT.parent/'data/replay-reconciliation'/str(int(time.time()*1000));folder.mkdir(parents=True,exist_ok=False)
    results=[];snapshots=[]
    for symbol in ['BTCUSDT','ETHUSDT']:
        original,raw=public_frame(symbol,'4h');frame=original.rename(columns=str.lower);rawbytes=json.dumps(raw,separators=(',',':')).encode();(folder/(symbol+'.json')).write_bytes(rawbytes);snapshots.append({'symbol':symbol,'sha256':hashlib.sha256(rawbytes).hexdigest()})
        split=int(len(frame)*.7);start=split+30
        rows=[{'at':int(at.timestamp()*1000),'close':float(row.close)} for at,row in frame.iterrows()]
        context=fit_return_context(rows[:split],rows[start:])
        for family in ['donchian_trend','ema_pullback','bollinger_meanrev']:
            signal=REGISTRY[family]().generate(frame)
            sigbytes=signal.to_json(date_format='iso').encode();(folder/(symbol+'-'+family+'.signals.json')).write_bytes(sigbytes)
            for mult in [1,2,3]:
                result=reconcile(frame,signal.side.to_numpy(),signal.stop_atr.to_numpy(),signal.tp_atr.to_numpy(),start,len(frame),mult)
                entry=float(frame.open.iloc[start])*(1+.0005*mult);qty=5/entry;exit=float(frame.close.iloc[-1])*(1-.0005*mult)
                buy_hold=(exit-entry)*qty-5*.001*mult-exit*qty*.001*mult
                results.append({'symbol':symbol,'family':family,'costMultiplier':mult,'signalSha256':hashlib.sha256(sigbytes).hexdigest(),
                                'buyHoldNetUsd':buy_hold,'cashNetUsd':0,'benchmarkNotionalUsd':5,'trainOnlyContext':context,**result})
    report={'mode':'INDEPENDENT_REPLAY_RECONCILIATION','at':int(time.time()*1000),'snapshots':snapshots,'results':results,'passed':all(r['status']=='MATCH' for r in results),'liveOrders':False,'promotionAllowed':False,'scope':'Research OHLC path only; production context gates are separate and unchanged.'}
    body=json.dumps(report,indent=2);(folder/'report.json').write_text(body,encoding='utf-8')
    target=ROOT/'work/public-feed/replay-reconciliation.json';tmp=target.with_suffix('.tmp');tmp.write_text(body,encoding='utf-8');tmp.replace(target)
    print(json.dumps({'cases':len(results),'passed':report['passed'],'mismatches':[r for r in results if r['status']!='MATCH'],'folder':str(folder)}))
    if not report['passed']:raise SystemExit(1)
if __name__=='__main__':main()
