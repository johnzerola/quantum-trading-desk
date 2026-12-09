"""Bounded native research worker. Public OHLCV only; never reads API secrets or sends orders."""
import sys, json, time, os, hashlib, urllib.request, warnings
from pathlib import Path
# pythonw has no console streams; progress bars/native libraries still expect writable handles.
if sys.stdout is None:sys.stdout=open(os.devnull,'w',encoding='utf-8')
if sys.stderr is None:sys.stderr=open(os.devnull,'w',encoding='utf-8')
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'work/engine-libs'))
os.environ.setdefault('OMP_NUM_THREADS','1')
os.environ.setdefault('NUMBA_NUM_THREADS','1')
os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import numpy as np
import pandas as pd
import optuna
from river import drift
from backtesting import Strategy
from backtesting.lib import FractionalBacktest
import truststore

FEED=ROOT/'work/public-feed'
FAMILIES=['trend','breakout','pullback']

from technical_features import features

def signals(d,family,adx_min=20,volume_min=.8):
    regime=(d.Close>d.ema200)&(d.ema20>d.ema50)&(d.adx>=adx_min)&d.atrPct.between(.15,5)&(d.volumeRatio>=volume_min)
    if family=='trend':entry=regime&(d.macd>d.macdSignal)&d.rsi.between(50,70)
    elif family=='breakout':entry=regime&(d.Close>d.High.rolling(20).max().shift())
    elif family=='pullback':entry=regime&d.rsi.between(40,55)&(d.Close>d.ema20)&(d.Close.shift()<=d.ema20.shift())
    else:raise ValueError('Unknown strategy')
    exit=(d.Close<d.ema50)|(d.rsi>80)
    entry.iloc[:200]=False
    return entry.fillna(False).to_numpy(),exit.fillna(False).to_numpy()

def simulate(d,p,start,end,cost=1):
    entry,exit=signals(d,p['family'],p['adx'],p['volume']);cash=10000.;position=None;trades=[];curve=[];peak=10000.;dd=0
    fee=.001*cost;slip=.0005*cost
    for i in range(start,end):
        bar=d.iloc[i];previous=d.iloc[i-1]
        def close(px,reason):
            nonlocal cash,position
            proceeds=position['qty']*px*(1-slip)*(1-fee);cash+=proceeds
            trades.append({'entryBar':position['bar'],'exitBar':i,'net':proceeds-position['cost'],'reason':reason,
                           'quantity':position['qty'],'entryFill':position['entry'],'exitFill':px*(1-slip)});position=None
        just_closed=False
        if position and (exit[i-1] or i-position['bar']>=30):close(bar.Open,'previous_signal_or_time');just_closed=True
        if not position and not just_closed and entry[i-1]:
            # Expected target must exceed modeled round-trip costs by 3x, no chase of tiny moves.
            target_distance=3*previous.atr/previous.Close
            if target_distance>3*(2*fee+2*slip) and cash>=20:
                px=bar.Open*(1+slip);qty=20/(px*(1+fee));cash-=20
                position={'qty':qty,'cost':20.,'bar':i,'entry':px,'stop':px-2*previous.atr,'target':px+3*previous.atr}
        if position:
            if bar.Open<=position['stop']:close(bar.Open,'gap_stop')
            elif bar.Low<=position['stop']:close(position['stop'],'stop_adverse_first')
            elif bar.High>=position['target']:close(position['target'],'target')
        if position and i==end-1:close(bar.Close,'window_end')
        equity=cash+(position['qty']*bar.Close*(1-slip)*(1-fee) if position else 0)
        peak=max(peak,equity);dd=max(dd,(peak-equity)/peak*100);curve.append(equity)
    net=cash-10000;gain=sum(max(0,t['net']) for t in trades);loss=-sum(min(0,t['net']) for t in trades)
    bh=20/(d.iloc[start].Open*(1+slip)*(1+fee))*d.iloc[end-1].Close*(1-slip)*(1-fee)-20
    return {'netUsd':net,'closed':len(trades),'winRate':sum(t['net']>0 for t in trades)/len(trades) if trades else None,
            'profitFactor':gain/loss if loss else None,'drawdownPct':dd,'buyHoldNetUsd':bh,'cashNetUsd':0,'trades':trades}

def vectorbt_check(metrics):
    import vectorbt as vbt
    trades=metrics['trades']
    if not trades:return {'engine':'vectorbt','version':vbt.__version__,'status':'NO_TRADES_TO_RECONCILE','closed':0}
    sizes=[];prices=[]
    for t in trades:
        sizes.extend([t['quantity'],-t['quantity']]);prices.extend([t['entryFill'],t['exitFill']])
    portfolio=vbt.Portfolio.from_orders(pd.Series(prices),size=pd.Series(sizes),price=pd.Series(prices),
                                       fees=.001,init_cash=10000,slippage=0)
    net=float(portfolio.final_value()-10000)
    return {'engine':'vectorbt','version':vbt.__version__,'mode':'FILL_LEDGER_RECONCILIATION',
            'trades':len(trades),'netUsd':net,'referenceNetUsd':metrics['netUsd'],
            'differenceUsd':float(net-metrics['netUsd']),'passed':bool(abs(net-metrics['netUsd'])<1e-6),
            'limitations':'Same supplied fills; checks accounting, not independent signal discovery or realistic fills.'}

def native_check(d,p,start,end):
    ent,ex=signals(d,p['family'],p['adx'],p['volume'])
    frame=d.iloc[max(0,start-201):end][['Open','High','Low','Close','Volume']].copy()
    offset=max(0,start-201);frame['Entry']=ent[offset:end];frame['Exit']=ex[offset:end]
    frame['ATR']=d.atr.iloc[offset:end];frame['Allowed']=[i>=start for i in range(offset,end)]
    class Check(Strategy):
        def init(self):self.openbar=0
        def next(self):
            if self.position:
                if self.data.Exit[-1] or len(self.data)-self.openbar>=30:self.position.close()
                return
            if not self.data.Allowed[-1] or not self.data.Entry[-1]:return
            px=self.data.Close[-1];atr=self.data.ATR[-1]*1e-8
            if 3*atr/px<=3*.003:return
            qty=int(20/px)
            if qty>0 and px>2*atr:
                self.buy(size=qty,sl=px-2*atr,tp=px+3*atr);self.openbar=len(self.data)
    with warnings.catch_warnings():
        warnings.simplefilter('ignore')
        result=FractionalBacktest(frame,Check,cash=10000,commission=.001,spread=.001,trade_on_close=False,
                                 exclusive_orders=True,finalize_trades=True,fractional_unit=1e-8).run()
    return {'engine':'backtesting.py','version':__import__('backtesting').__version__,'netUsd':float(result['Equity Final [$]']-10000),
            'closed':int(result['# Trades']),'drawdownPct':abs(float(result['Max. Drawdown [%]'])),
            'limitations':'Cross-check only: native bracket/gap/spread semantics differ; not an exact reconciliation.'}

def run_dataset(d,symbol,raw_hash):
    n=len(d);train_end=int(n*.6);valid_end=int(n*.8);embargo=30
    ledger=[];optuna.logging.set_verbosity(optuna.logging.WARNING)
    def objective(trial):
        p={'family':trial.suggest_categorical('family',FAMILIES),'adx':trial.suggest_int('adx',18,28,step=5),
           'volume':trial.suggest_categorical('volume',[.8,1.,1.2])}
        metrics=simulate(d,p,201,train_end)
        score=metrics['netUsd']-metrics['drawdownPct']*100 if metrics['closed']>=5 else -10000.
        ledger.append({'trial':trial.number,'params':p,'train':metrics,'score':score});return score
    study=optuna.create_study(direction='maximize',sampler=optuna.samplers.TPESampler(seed=1729,n_startup_trials=6))
    study.optimize(objective,n_trials=12,n_jobs=1)
    # Validation selects from three predeclared families; final data never tunes selection.
    candidates=[]
    for family in FAMILIES:
        trials=[x for x in ledger if x['params']['family']==family]
        if not trials:continue
        best=max(trials,key=lambda x:x['score']);p=best['params'];v=simulate(d,p,train_end+embargo,valid_end)
        candidates.append({'params':p,'train':best['train'],'validation':v})
    eligible=[x for x in candidates if x['validation']['closed']>=3]
    chosen=max(eligible or candidates,key=lambda x:x['validation']['netUsd']-100*x['validation']['drawdownPct'])
    p=chosen['params'];final=[{'costMultiplier':c,**simulate(d,p,valid_end+embargo,n,c)} for c in [1,2,3]]
    detector=drift.ADWIN();changes=[]
    returns=np.log(d.Close/d.Close.shift()).fillna(0)
    for i,v in enumerate(returns):
        detector.update(float(abs(v)))
        if detector.drift_detected:changes.append({'bar':i,'at':int(d.index[i].timestamp()*1000)})
    latest=d.iloc[-1];ent,ex=signals(d,p['family'],p['adx'],p['volume'])
    status='NO_EDGE_DEMONSTRATED' if final[0]['netUsd']<=0 or final[-1]['netUsd']<=0 else 'REQUIRES_FORWARD_VALIDATION'
    if min(x['closed'] for x in final)<10:status='INSUFFICIENT_FINAL_TRADES'
    return {'symbol':symbol,'interval':'4h','dataSha256':raw_hash,'rows':n,'range':[d.index[0].isoformat(),d.index[-1].isoformat()],
      'split':{'trainEnd':train_end,'validationStart':train_end+embargo,'validationEnd':valid_end,'finalStart':valid_end+embargo,'embargoBars':embargo},
      'trials':ledger,'candidates':candidates,'selected':p,'final':final,'status':status,'promotionAllowed':False,
      'nativeCrossCheck':native_check(d,p,valid_end+embargo,n),
      'vectorbtCrossCheck':vectorbt_check(chosen['train']),
      'drift':{'engine':'river.ADWIN','mode':'OBSERVE_ONLY','changes':changes},
      'technical':{'at':int(d.index[-1].timestamp()*1000),'close':float(latest.Close),
          **{k:float(latest[k]) if np.isfinite(latest[k]) else None for k in ['ema20','ema50','ema200','rsi','adx','atrPct','volumeRatio','macd','macdSignal']},
          'entryCandidate':bool(ent[-1]),'exitCandidate':bool(ex[-1]),'ordersAllowed':False}}

def public_frame(symbol):
    url=f'https://data-api.binance.vision/api/v3/klines?symbol={symbol}&interval=4h&limit=1000'
    with urllib.request.urlopen(url,timeout=25) as res:raw=json.load(res)
    now=time.time()*1000;closed=[x for x in raw if x[6]<now]
    rows=[[x[0],*[float(x[i]) for i in range(1,6)]] for x in closed]
    return features(rows),closed

def refresh_context():
    truststore.inject_into_ssl();reports=[]
    for symbol in ['BTCUSDT','ETHUSDT']:
        d,_=public_frame(symbol);last=d.iloc[-1]
        reports.append({'symbol':symbol,'technical':{'at':int(d.index[-1].timestamp()*1000),'close':float(last.Close),
            **{k:float(last[k]) if np.isfinite(last[k]) else None for k in ['ema20','ema50','ema200','rsi','adx','atrPct','volumeRatio','macd','macdSignal']},'ordersAllowed':False}})
    data={'mode':'RESEARCH_ONLY','at':int(time.time()*1000),'reports':reports,'source':'public_closed_4h','ordersAllowed':False}
    temp=FEED/'technical-context.json.tmp';temp.write_text(json.dumps(data,allow_nan=False),'utf-8');os.replace(temp,FEED/'technical-context.json')
    return data

def run():
    truststore.inject_into_ssl();FEED.mkdir(parents=True,exist_ok=True)
    reports=[]
    for symbol in ['BTCUSDT','ETHUSDT']:
        d,closed=public_frame(symbol);reports.append(run_dataset(d,symbol,hashlib.sha256(json.dumps(closed).encode()).hexdigest()))
        if symbol=='BTCUSDT':
            from freqtrade_quant_adapter import check
            from nautilus_replay_adapter import replay_check
            reports[-1]['freqtradeInterface']=check(d)
            reports[-1]['nautilusReplay']=replay_check(d)
    output={'mode':'RESEARCH_ONLY','at':int(time.time()*1000),'promotionAllowed':False,'ordersAllowed':False,
            'engines':{'optuna':optuna.__version__,'river':__import__('river').__version__,'backtesting':__import__('backtesting').__version__},
            'reports':reports,'limitations':['Repeated rolling holdouts are diagnostics, not independent new evidence.',
                'Long-only 4h candidates with fixed US$20 notional. No leverage, no wallet mutation.',
                '12 train trials per asset; all trials logged. Final period never used by optimizer.',
                'ADX/ATR/EMA/RSI are mathematical features, not probabilities of success.']}
    import importlib.metadata
    output['engines'].update({name:importlib.metadata.version(name) for name in ['vectorbt','nautilus_trader','freqtrade']})
    temp=FEED/'quant-engines.json.tmp';temp.write_text(json.dumps(output,allow_nan=False),'utf-8');os.replace(temp,FEED/'quant-engines.json')
    (FEED/'quant-engine-error.json').write_text(json.dumps({'at':output['at'],'error':None}),'utf-8')
    return output

if __name__=='__main__':
    import argparse,msvcrt
    parser=argparse.ArgumentParser();parser.add_argument('--loop',action='store_true');args=parser.parse_args()
    FEED.mkdir(parents=True,exist_ok=True);lock=open(FEED/'quant-engine.lock','a+b');lock.seek(0);lock.write(b'0');lock.flush();lock.seek(0)
    try:msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
    except OSError:raise SystemExit(0)
    last_research=0
    while True:
        failed=False
        try:refresh_context()
        except Exception as exc:
            (FEED/'technical-context-error.json').write_text(json.dumps({'at':int(time.time()*1000),'error':str(exc)[:250]}),'utf-8')
        try:
            if time.time()-last_research>=21600:
                r=run();last_research=time.time();print(json.dumps({'engines':r['engines'],'reports':[{'symbol':x['symbol'],'status':x['status'],'final':[{k:y[k] for k in ['costMultiplier','netUsd','closed']} for y in x['final']]} for x in r['reports']]}),flush=True)
        except Exception as exc:
            failed=True
            (FEED/'quant-engine-error.json').write_text(json.dumps({'at':int(time.time()*1000),'error':str(exc)[:250]}),'utf-8')
            if not args.loop:raise
        if not args.loop:break
        time.sleep(300)
