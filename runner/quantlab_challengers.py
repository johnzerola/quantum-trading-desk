"""Frozen parameter challengers: same production context vetoes, no live broker or wallet writes."""
import sys,os,json,time,math,hashlib,sqlite3
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(ROOT/'work/engine-libs'),str(ROOT/'integrations/quantlab/quantlab_project'),str(ROOT/'runner')]
from challenger_policy import VARIANTS,qualifies,allowed_params,qualification_blockers
from regime_research import replay
from replay_contract import VERSION
from quantlab_bridge import public_frame,clean
from quantlab.strategies import REGISTRY
from technical_features import features
import numpy as np

FEED=ROOT/'work/public-feed'
DATA=ROOT.parent/'data'

def lower_bound(pnls,trials):
    if len(pnls)<30:return None
    rng=np.random.default_rng(20261211);n=len(pnls);p=np.array(pnls);means=[]
    for _ in range(10000):
        starts=rng.integers(0,n,size=(n+2)//3);sample=np.concatenate([p[(i+np.arange(3))%n] for i in starts])[:n];means.append(float(sample.mean()))
    return float(np.quantile(means,.05/max(1,trials)))

def main():
    DATA.mkdir(parents=True,exist_ok=True);db=sqlite3.connect(DATA/'quantlab-challengers.sqlite',timeout=15)
    db.execute('pragma journal_mode=WAL');db.execute('pragma synchronous=FULL')
    db.execute('create table if not exists frozen(id text primary key,at integer,payload text)')
    db.execute('create table if not exists observations(at integer,id text,payload text,primary key(at,id))')
    db.execute('create table if not exists market_bars(symbol text,timeframe text,at integer,payload text,primary key(symbol,timeframe,at))')
    now=int(time.time()*1000);results=[];models=[]
    for symbol in ['BTCUSDT','ETHUSDT']:
        frames={tf:public_frame(symbol,tf)[0].rename(columns=str.lower) for tf in ['4h','15m']}
        # Preserve observations as the rolling API window advances; future experiments can
        # use longer development history without overwriting earlier frozen experiments.
        for timeframe,archived_frame in frames.items():
            for at,bar in archived_frame.iterrows():
                values=[float(bar[k]) for k in ['open','high','low','close','volume']]
                stamp=int(at.timestamp());payload=json.dumps(values,separators=(',',':'))
                old=db.execute('select payload from market_bars where symbol=? and timeframe=? and at=?',(symbol,timeframe,stamp)).fetchone()
                if old and old[0]!=payload:raise ValueError('Archived closed bar changed; refusing silent replacement')
                db.execute('insert or ignore into market_bars values(?,?,?,?)',(symbol,timeframe,stamp,payload))
        db.commit()
        four=frames['4h'];tech=features([[int(t.timestamp()*1000),r.open,r.high,r.low,r.close,r.volume] for t,r in four.iterrows()])
        close_times=tech.index.view('int64')//1000000+14400000
        for family,params_list in VARIANTS.items():
            cls=REGISTRY[family];tf='15m' if cls.kind=='day' else '4h';frame=frames[tf];duration=900 if tf=='15m' else 14400;n=len(frame);cut=int(n*.7);warm=int(n*.5)+30
            id=f'quantlab-{symbol}-{family}'
            def gate(i,side):
                signal_at=int(frame.index[i].timestamp()*1000);j=int(np.searchsorted(close_times,signal_at,side='right'))-1
                if j<0 or signal_at-int(close_times[j])>28800000:return False
                t=tech.iloc[j];needed=['adx','atrPct','volumeRatio','ema20','ema50','ema200','rsi','Close']
                if not all(math.isfinite(float(t[k])) for k in needed):return False
                if not .15<=t.atrPct<=5:return False
                if family in ['bollinger_meanrev','vwap_reversion']:
                    return t.adx<20 and 30<=t.rsi<=70 and t.volumeRatio>=.5
                return t.adx>=20 and t.volumeRatio>=.8 and ((side==1 and t.Close>t.ema200 and t.ema20>t.ema50) or (side==-1 and t.Close<t.ema200 and t.ema20<t.ema50))
            def evaluate(params,start,end,mult=1):
                strategy=cls(**params);sig=strategy.generate(frame);prefix=strategy.generate(frame.iloc[:cut])
                causal=np.array_equal(prefix.side.to_numpy(),sig.side.iloc[:cut].to_numpy())
                side=sig.side.to_numpy().copy()
                # Identical cost/target gate; reduced sizing preserves the original risk ceiling.
                from regime_research import atr
                a=atr(frame).to_numpy();stop=100*sig.stop_atr.to_numpy()*a/frame.close.to_numpy();target=100*sig.tp_atr.to_numpy()*a/frame.close.to_numpy()
                missing=~np.isfinite(target);target[missing]=np.maximum(.9,np.minimum(15,2*stop[missing]))
                side[target+1e-12<3*(.3*mult)]=0
                m=replay(frame,side,sig.stop_atr.to_numpy(),sig.tp_atr.to_numpy(),start,end,mult,gate,max_bars=12 if tf=='15m' else 6,original_risk=True)
                return m,causal
            experiment_id=id+'@'+VERSION
            row=db.execute('select payload from frozen where id=?',(experiment_id,)).fetchone()
            if row:
                frozen=json.loads(row[0]);chosen=frozen['params'];validation=frozen['validation'];boundary=frozen['boundary']
            else:
                ranked=[]
                # Choose from development only, then validate; prospective boundary is never rolled back.
                for params in params_list:
                    train,causal=evaluate(params,250,warm-30)
                    ranked.append((train['netUsd'] if train['trades']>=30 and causal else -1e9,params))
                chosen=max(ranked,key=lambda x:x[0])[1];validation,causal=evaluate(chosen,warm,cut)
                boundary=int(frame.index[-1].timestamp());frozen={'params':chosen,'validation':validation,'boundary':boundary,'frozenAt':now}
                db.execute('insert into frozen values(?,?,?)',(experiment_id,now,json.dumps(clean(frozen))));db.commit()
            start=next((i for i,t in enumerate(frame.index) if t.timestamp()>boundary),n)
            final={'trades':0,'netUsd':0,'pnls':[]};stress=dict(final);baseline=dict(final);causal=True
            if start<n-30:
                final,causal=evaluate(chosen,start,n);stress,_=evaluate(chosen,start,n,2);baseline,_=evaluate({},start,n)
            lower=lower_bound(final['pnls'],len(VARIANTS)*2*2)
            passed=causal and qualifies(validation,final,stress,baseline,lower)
            blockers=qualification_blockers(validation,final,stress,baseline,lower,n-start)
            development_failed=validation['trades']<30 or validation['netUsd']<=0
            # Only a new-period qualified version can be offered for paper execution.
            version=hashlib.sha256(json.dumps([id,VERSION,chosen,boundary],sort_keys=True).encode()).hexdigest()
            result={'replayVersion':VERSION,'id':id,'symbol':symbol,'strategy':family,'timeframe':tf,'params':chosen,'version':version,'frozenAt':frozen['frozenAt'],'boundary':boundary,'newClosedBars':n-start,'validation':validation,'prospectiveFinal':final,'stressedFinal':stress,'baseline':baseline,'bootstrapLower':lower,'causal':bool(causal),'status':'QUALIFIED_PAPER' if passed else 'REJECTED_DEVELOPMENT' if development_failed else 'WAITING_FORWARD_VALIDATION','blockers':blockers,'earliest31BarsCloseAt':(boundary+32*duration)*1000,'nextAction':'New separately frozen development experiment required; waiting alone cannot repair this frozen validation.' if development_failed else 'Accumulate new observations without changing parameters.','retiredAgentsRemainRetired':True}
            results.append(result);db.execute('insert into observations values(?,?,?)',(now,id,json.dumps(clean(result))))
            if passed:models.append({**result,'expiresAt':now+86400000})
    db.commit();db.close()
    report={'mode':'QUANTLAB_CHALLENGERS','at':now,'liveOrders':False,'models':models,'results':results,
            'limitations':['Frozen candidates; no repeated holdout promotion. Expanding-window measurements remain dependent.','Costs doubled and baseline comparison; no guarantee of profit.','OHLC replay and closed 4h vetoes; no queue/funding/impact.','Retired agents are never reactivated by this report.']}
    target=FEED/'quantlab-challengers.json';tmp=target.with_suffix('.tmp');tmp.write_text(json.dumps(clean(report),allow_nan=False),encoding='utf-8');os.replace(tmp,target)
    print(json.dumps({'candidates':len(results),'qualified':len(models),'statusCounts':{s:sum(r['status']==s for r in results) for s in sorted(set(r['status'] for r in results))}}))
if __name__=='__main__':main()
