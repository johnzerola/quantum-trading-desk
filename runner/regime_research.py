"""Bounded comparative research; immutable runs, no wallet access or live orders."""
import sys,os,json,time,hashlib,math,itertools
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(ROOT/'work/engine-libs'),str(ROOT/'integrations/quantlab/quantlab_project'),str(ROOT/'runner')]
os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import numpy as np
import pandas as pd
from replay_contract import exit_levels,VERSION as REPLAY_VERSION
FEED=ROOT/'work/public-feed'
ARCHIVE=ROOT.parent/'data/regime-research'

def atr(frame,n=14):
    previous=frame.close.shift()
    tr=pd.concat([frame.high-frame.low,(frame.high-previous).abs(),(frame.low-previous).abs()],axis=1).max(axis=1)
    return tr.ewm(alpha=1/n,adjust=False,min_periods=n).mean()

def indicators(frame):
    c=frame.close;delta=c.diff();g=delta.clip(lower=0).ewm(alpha=1/14,adjust=False).mean();l=(-delta.clip(upper=0)).ewm(alpha=1/14,adjust=False).mean()
    rsi=100-100/(1+g/l.replace(0,np.nan));rsi.loc[(l==0)&(g>0)]=100
    macd=c.ewm(span=12,adjust=False).mean()-c.ewm(span=26,adjust=False).mean()
    histogram=macd-macd.ewm(span=9,adjust=False).mean()
    side=np.where((rsi<35)&(histogram>histogram.shift()),1,np.where((rsi>65)&(histogram<histogram.shift()),-1,0))
    return side

def replay(frame,side,stop_atr,target_atr,start,end,mult=1,allow_entry=None,max_bars=30,original_risk=False):
    a=atr(frame,14).to_numpy();trades=[];position=None;maxloss=0;events=[]
    def close_position(p,price,bar,reason):
        fill=price*(1-p['side']*.0005*mult);net=(fill-p['entry'])*p['qty']*p['side']-p['fee']-fill*p['qty']*.001*mult
        trades.append(net);events.append({'entryBar':p['bar'],'exitBar':bar,'side':p['side'],'entry':p['entry'],'exit':fill,'quantity':p['qty'],'feeIn':p['fee'],'feeOut':fill*p['qty']*.001*mult,'pnl':net,'reason':reason})
    for i in range(start,end):
        bar=frame.iloc[i];exited=False
        if position:
            p=position;long=p['side']==1;px=None
            # A known previous signal/time exit executes at open before unknown intrabar extrema.
            if side[i-1]!=p['side'] or i-p['bar']>=max_bars:px=bar.open
            elif (long and bar.open<=p['stop']) or (not long and bar.open>=p['stop']):px=bar.open
            elif (long and bar.low<=p['stop']) or (not long and bar.high>=p['stop']):px=p['stop']
            elif (long and bar.open>=p['target']) or (not long and bar.open<=p['target']):px=p['target']
            elif (long and bar.high>=p['target']) or (not long and bar.low<=p['target']):px=p['target']
            if px is not None:
                close_position(p,px,i,'open_signal_time_or_bracket');position=None;exited=True
        if not position and not exited and side[i-1] in (-1,1):
            if allow_entry is not None and not allow_entry(i,int(side[i-1])):continue
            stop=100*float(stop_atr[i-1])*a[i-1]/frame.close.iloc[i-1];target=100*float(target_atr[i-1])*a[i-1]/frame.close.iloc[i-1]
            if not math.isfinite(target):target=max(.9,min(20,2*stop))
            if not (.15<=stop<=10 and .9<=target<=20):continue
            if original_risk and not (.15<=stop<=5 and .9<=target<=15):continue
            # Freeze base position size while stressing costs; shrinking it would hide losses.
            notional=min(5,.2/((stop+.3)/100))
            if notional<5:continue
            s=int(side[i-1]);entry=bar.open*(1+s*.0005*mult)
            stop_market,target_market=exit_levels(entry,s,stop,target,.001*mult,.0005*mult)
            position=dict(side=s,entry=entry,qty=notional/entry,fee=notional*.001*mult,bar=i,stop=stop_market,target=target_market)
            # Adverse-first handling on entry candle as well.
            p=position;px=p['stop'] if (s==1 and bar.low<=p['stop']) or (s==-1 and bar.high>=p['stop']) else p['target'] if (s==1 and bar.high>=p['target']) or (s==-1 and bar.low<=p['target']) else None
            if px is not None:
                close_position(p,px,i,'entry_bar_bracket');position=None
    if position:
        close_position(position,frame.close.iloc[end-1],end-1,'window_close')
    return {'netUsd':sum(trades),'trades':len(trades),'maxTradeLossUsd':min(trades,default=0),'pnls':trades,'events':events,'replayVersion':REPLAY_VERSION}

def quantum_comparison(expected,cov):
    # Actual ideal p=1 QAOA statevector on 3 qubits, executed on classical CPU.
    n=3;states=np.array(list(itertools.product([0,1],repeat=n)));objective=states@expected-.5*np.einsum('bi,ij,bj->b',states,cov,states)-.1*(states.sum(axis=1)-1)**2
    begin=time.perf_counter();exact=int(np.argmax(objective));classic=time.perf_counter()-begin
    begin=time.perf_counter();best=None
    for gamma in np.linspace(0,2*np.pi,16,endpoint=False):
        for beta in np.linspace(0,np.pi,12,endpoint=False):
            psi=np.exp(1j*gamma*objective)/np.sqrt(8)
            for q in range(n):
                new=psi.copy()
                for i in range(8):new[i]=np.cos(beta)*psi[i]-1j*np.sin(beta)*psi[i^(1<<q)]
                psi=new
            probabilities=np.abs(psi)**2;expectation=float(probabilities@objective)
            if best is None or expectation>best[0]:best=(expectation,probabilities)
    qtime=time.perf_counter()-begin;choice=int(np.argmax(best[1]))
    return {'method':'ideal p=1 QAOA statevector on classical CPU','qubits':3,'classicalBaseline':'exhaustive enumeration of 8 allocations',
            'exactObjective':float(objective[exact]),'qaoaMostLikelyObjective':float(objective[choice]),'qaoaExpectation':best[0],
            'classicalSeconds':classic,'qaoaSecondsIncludingParameterSearch':qtime,'advantageDemonstrated':False,
            'hardwareQuantum':False,'executionAuthority':False,'note':'Historical allocation objective; no prediction of next price or proof of profit.'}

def main():
    from quantlab_bridge import public_frame,clean
    from quantlab.strategies import REGISTRY
    ARCHIVE.mkdir(parents=True,exist_ok=True);results=[];now=int(time.time()*1000);digests=[]
    # Freeze first-observation boundary. Future-only evidence stays distinct from reused history.
    boundary_file=ARCHIVE/'prospective-boundaries.json'
    boundaries=json.loads(boundary_file.read_text()) if boundary_file.exists() else {}
    prospective=[]
    for symbol in ['BTCUSDT','ETHUSDT']:
        original,raw=public_frame(symbol,'4h');frame=original.rename(columns=str.lower);digests.append(hashlib.sha256(json.dumps(raw).encode()).hexdigest());n=len(frame)
        if symbol not in boundaries:
            boundaries[symbol]=int(frame.index[-1].timestamp())
            temporary=boundary_file.with_suffix('.tmp');temporary.write_text(json.dumps(boundaries),encoding='utf-8');os.replace(temporary,boundary_file)
        future_start=next((i for i,t in enumerate(frame.index) if t.timestamp()>boundaries[symbol]),n)
        for name in ['bollinger_meanrev','donchian_trend','ema_pullback','rsi_macd']:
            if name=='rsi_macd':side=indicators(frame);sa=np.full(n,2.);ta=np.full(n,4.)
            else:
                sig=REGISTRY[name]().generate(frame);side=sig.side.to_numpy();sa=sig.stop_atr.to_numpy();ta=sig.tp_atr.to_numpy()
            cut=int(n*.7);embargo=30
            prefix=indicators(frame.iloc[:cut]) if name=='rsi_macd' else REGISTRY[name]().generate(frame.iloc[:cut]).side.to_numpy()
            causal=bool(np.array_equal(prefix,side[:cut]))
            validation=replay(frame,side,sa,ta,int(n*.5)+embargo,cut)
            final=[replay(frame,side,sa,ta,cut+embargo,n,m) for m in [1,2,3]]
            future=[replay(frame,side,sa,ta,future_start,n,m) for m in [1,2,3]] if n-future_start>=31 else []
            prospective.append({'id':f'quantlab-{symbol}-{name}','boundary':boundaries[symbol],
                'newClosedBars':n-future_start,'status':'DIAGNOSTIC_FUTURE_WINDOW' if future else 'WAITING_AT_LEAST_31_NEW_4H_BARS',
                'costs':future,'promotionAllowed':False,
                'note':'Frozen prospective boundary; expanding-window reports are dependent and never counted as independent repeated trials.'})
            passed=causal and validation['trades']>=30 and validation['netUsd']>0 and all(r['trades']>=30 and r['netUsd']>0 for r in final)
            results.append({'id':f'quantlab-{symbol}-{name}','symbol':symbol,'strategy':name,'timeframe':'4h','causalPrefixMatch':causal,
                'validation':validation,'final':final,'status':'PASSED_CAUSAL_COST_STRESS' if passed else 'REJECTED_OR_INSUFFICIENT_SAMPLE',
                'riskPolicy':{'estimatedStopBudgetUsd':.2,'notionalMaxUsd':20,'maxStopPct':10,'maxTargetPct':20,'stopClipped':False},
                'promotionAllowed':False})
    # All baseline inputs come from validation only, never the final performance.
    observations=[r['validation']['pnls'] for r in results[:3]];expected=np.array([np.mean(v) if v else 0 for v in observations])
    covariance=np.diag([np.var(v) if len(v)>1 else 1 for v in observations])
    report={'mode':'RESEARCH_ONLY','at':now,'results':results,'prospectiveValidation':prospective,'quantum':quantum_comparison(expected,covariance),'liveOrders':False,'promotionAllowed':False,
            'dataSha256':digests,'limitations':['Fixed hypotheses; repeated final windows are diagnostic, not new independent evidence.','OHLC fills lack queue/funding/impact.','RSI/MACD is research only until separate new-period qualification.']}
    payload=json.dumps(clean(report),allow_nan=False,ensure_ascii=False);runid=hashlib.sha256(payload.encode()).hexdigest()
    (ARCHIVE/(str(now)+'-'+runid[:12]+'.json')).write_text(payload,encoding='utf-8')
    target=FEED/'regime-research.json';temp=target.with_suffix('.tmp');temp.write_text(payload,encoding='utf-8');os.replace(temp,target)
    print(json.dumps({'results':len(results),'qualified':sum(r['status']=='PASSED_CAUSAL_COST_STRESS' for r in results),'quantumAdvantage':False,'archive':runid}))
if __name__=='__main__':main()
