"""Bounded read-only integration of the supplied QuantLab. No live broker or promotion routes."""
import sys,os,json,time,math,hashlib,threading,sqlite3,copy,urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
PACKAGE=ROOT/'integrations/quantlab/quantlab_project'
sys.path[:0]=[str(PACKAGE),str(ROOT/'work/engine-libs'),str(ROOT/'runner')]
os.environ['QUANTLAB_LIVE']='0'
os.environ.setdefault('NUMBA_NUM_THREADS','1');os.environ.setdefault('OMP_NUM_THREADS','1')
if sys.stdout is None:sys.stdout=open(os.devnull,'w')
if sys.stderr is None:sys.stderr=open(os.devnull,'w')
from quantlab.config import load_config
from quantlab.strategies import REGISTRY
from quantlab.backtest.engine import run_backtest
from quantlab.regime.regime import classify
from quantlab.data.features import entry_features
from quantlab.knowledge.store import Store
from quantlab.knowledge.docs import ensure_cards
from quantlab.learning.meta_model import MetaModel
from quantlab.learning.diagnose import diagnose
from quantlab.learning.assertiveness import report as accuracy_report
from quantlab.factory.genome import Genome
import numpy as np,pandas as pd

DATA=Path(os.environ.get('QUANTLAB_DATA_DIR',ROOT.parent/'data'));FEED=Path(os.environ.get('PUBLIC_FEED_DIR',ROOT/'work/public-feed'))

def public_frame(symbol,interval='4h'):
    if interval not in ['4h','15m']:raise ValueError('Unsupported timeframe')
    seconds=14400 if interval=='4h' else 900
    import truststore
    truststore.inject_into_ssl()
    with urllib.request.urlopen(f'https://data-api.binance.vision/api/v3/klines?symbol={symbol}&interval={interval}&limit=1000',timeout=20) as r:raw=json.load(r)
    rows=[x for x in raw if x[6]<time.time()*1000]
    frame=pd.DataFrame([[float(x[i]) for i in range(1,6)] for x in rows],columns=['Open','High','Low','Close','Volume'],index=pd.to_datetime([x[0] for x in rows],unit='ms',utc=True))
    if len(rows)<800 or not frame.index.is_monotonic_increasing or frame.index.has_duplicates or not np.isfinite(frame.to_numpy()).all():raise ValueError('Invalid public bars')
    if not (np.diff(frame.index.astype('datetime64[ns, UTC]').asi8)==seconds*1000000000).all():raise ValueError('Candle gap')
    if (frame[['Open','High','Low','Close']]<=0).any().any() or (frame.Volume<0).any() or (frame.High<frame[['Open','Close']].max(axis=1)).any() or (frame.Low>frame[['Open','Close']].min(axis=1)).any():raise ValueError('Invalid OHLCV')
    return frame,rows

def clean(value):
    if isinstance(value,dict):return {str(k):clean(v) for k,v in value.items()}
    if isinstance(value,(tuple,list)):return [clean(v) for v in value]
    if isinstance(value,np.ndarray):return clean(value.tolist())
    if isinstance(value,(np.integer,)):return int(value)
    if isinstance(value,(float,np.floating)):return float(value) if math.isfinite(value) else None
    if isinstance(value,(np.bool_,)):return bool(value)
    if isinstance(value,(pd.Timestamp,)):return value.isoformat()
    return value

def safe_config():
    cfg=load_config();cfg.update(capital=10000,db_path=str(DATA/'quantlab-research.sqlite'),data_dir=str(ROOT/'research-input'))
    cfg['execution'].update(mode='paper',testnet=True,max_notional_usd=20,max_daily_loss_usd=3)
    cfg['explore']['enabled']=False;cfg['factory']['enabled']=False;cfg['llm']['enabled']=False
    cfg['costs'].update(fee=.001,slippage=.0005,funding_daily=0)
    # max_leverage here is a simulator exposure cap: 0.002 * 10k = US$20, not leverage.
    cfg['risk'].update(risk_per_trade=.0005,max_leverage=.002,max_total_exposure=.01)
    cfg['lab'].update(workers=1,n_random=10,wf_folds=2)
    return cfg

def store_open():
    DATA.mkdir(exist_ok=True);s=Store(str(DATA/'quantlab-research.sqlite'))
    s.db.execute('PRAGMA journal_mode=WAL');s.db.execute('PRAGMA synchronous=FULL');ensure_cards(s)
    return s

def import_main_summary():
    """Read authority once, never modify it or reconstruct missing seven fills."""
    path=Path(os.environ.get('MAIN_STATE_DB',DATA/'paper-state.json.sqlite'))
    db=sqlite3.connect('file:'+path.as_posix()+'?mode=ro',uri=True)
    try:
        row=db.execute('SELECT sha256,payload FROM snapshots ORDER BY sequence DESC LIMIT 1').fetchone()
        if not row or hashlib.sha256(row[1].encode()).hexdigest()!=row[0]:raise ValueError('Main wallet checksum invalid')
        state=json.loads(row[1]);ops=state['operations']
        return {'detailedOperations':len(ops),'closedDetailedOperations':sum(o['status']=='closed' for o in ops),
                'missingDetailedOperations':state.get('recovery',{}).get('missingDetailedOperations',0),
                'note':'No import into training: historical fills lack verified per-decision feature snapshots. Seven aggregate trades never become samples.'}
    finally:db.close()

def sample_rows(trades):
    if trades is None or not len(trades):return []
    out=trades.to_dict('records')
    for r in out:
        r.setdefault('stop_atr',2.);r.setdefault('rr',0.);r.setdefault('strategy','research')
        if isinstance(r['entry_ts'],pd.Timestamp):r['entry_ts']=r['entry_ts'].timestamp()
        if isinstance(r['exit_ts'],pd.Timestamp):r['exit_ts']=r['exit_ts'].timestamp()
    return out

def run_research():
    cfg=safe_config();store=store_open();results=[];learning=[];proposals=[];frames={};development_returns={};diagnostics={}
    try:
        for symbol in ['BTCUSDT','ETHUSDT']:
            datasets={tf:public_frame(symbol,tf) for tf in ['4h','15m']}
            frames[symbol]=datasets['4h'][0].rename(columns=str.lower)
            for name,cls in sorted(REGISTRY.items()):
                tf='15m' if cls.kind=='day' else '4h';original,raw=datasets[tf]
                frame=original[['Open','High','Low','Close','Volume']].rename(columns=str.lower)
                if frame.index[-1]+pd.Timedelta(minutes=15 if tf=='15m' else 240)>pd.Timestamp.now(tz='UTC'):raise ValueError('Open candle')
                n=len(frame);split=int(n*.7);embargo=30;labels=classify(frame)
                # Frozen defaults. No full parameter sweep or look at final data to select a winner.
                strategy=cls();sig=strategy.generate(frame);prefix=strategy.generate(frame.iloc[:split])
                prefix_ok=bool(np.allclose(sig.iloc[:split]['side'].to_numpy(),prefix['side'].to_numpy(),equal_nan=True))
                if not prefix_ok:
                    results.append({'symbol':symbol,'strategy':name,'status':'BLOCKED_PREFIX_INVARIANCE'});continue
                train=run_backtest(frame.iloc[:split],strategy,cfg,with_features=True)
                if tf=='4h':development_returns[symbol+':'+name]=train.equity.pct_change().fillna(0).reset_index(drop=True)
                selected=[]
                for mult in [1,2,3]:
                    c=copy.deepcopy(cfg);c['costs']['fee']*=mult;c['costs']['slippage']*=mult
                    # Warmup indicators only, trading masked before final start; no warmup positions enter test.
                    cut=split+embargo;start=max(0,cut-300);test=frame.iloc[start:]
                    prep_sig=strategy.generate(test).copy();prep_sig.loc[test.index<frame.index[cut],'side']=0
                    from quantlab.data.features import atr
                    run=run_backtest(test,strategy,c,prepared=(prep_sig,atr(test,14),classify(test)),with_features=True)
                    equity=run.equity.loc[frame.index[cut]:]
                    net=float(run.equity.iloc[-1]-cfg['capital']) if len(run.equity) else 0.
                    tr=run.trades
                    metrics={'costMultiplier':mult,'netUsd':net,'closed':len(tr),'winRate':float((tr.pnl>0).mean()) if len(tr) else None,
                             'maxDrawdown':float((1-equity/equity.cummax()).max()) if len(equity) else None}
                    selected.append(metrics)
                item={'symbol':symbol,'timeframe':tf,'strategy':name,'params':strategy.params,'rows':n,'dataSha256':hashlib.sha256(json.dumps(raw).encode()).hexdigest(),
                      'developmentEnd':split,'finalStart':split+embargo,'embargoBars':embargo,'prefixSignalsMatch':prefix_ok,
                      'developmentTrades':len(train.trades),'final':selected,'promotionAllowed':False,
                      'status':'NO_EDGE_DEMONSTRATED' if selected[0]['netUsd']<=0 else 'REQUIRES_NEW_PERIOD_VALIDATION',
                      'latestSignal':int(sig.side.iloc[-1]),'regime':str(labels.iloc[-1])}
                if selected[0]['closed']<30:item['status']='INSUFFICIENT_SAMPLE'
                results.append(item)
                store.add_experiment(name,symbol,tf,strategy.params,clean(item),'RESEARCH_ONLY',['No promotion; fixed defaults diagnostic'])
                proposal=Genome(name,symbol,tf,params=strategy.params,notes='Imported fixed-default hypothesis; never promoted').to_dict();proposals.append(proposal)
                samples=sample_rows(train.trades)
                meta=MetaModel(cfg);m=meta.fit(samples)
                learning.append({'symbol':symbol,'strategy':name,'source':'HISTORICAL_RESEARCH_ONLY','meta':clean(m),
                                 'diagnosis':clean(diagnose(pd.DataFrame(samples),cfg)) if samples else {'n':0},
                                 'accuracy':clean(accuracy_report(train.trades)) if len(train.trades) else {'n':0},
                                 'appliedToOrders':False})
                store.post_card(proposal['id'],clean({'strategy':name,'symbol':symbol,'final':selected,'stage':'RESEARCH_ONLY'}))
        # Optional statistical modules use only development data; never affect allocation/orders.
        from quantlab.portfolio.hrp import hrp_weights,cvar
        from quantlab.backtest.cpcv import cpcv_pbo
        common=pd.concat({k:v.close.pct_change() for k,v in frames.items()},axis=1).dropna()
        dev=common.iloc[:int(len(common)*.7)]
        diagnostics['portfolio']={'weights':clean(hrp_weights(dev).to_dict()),'cvar95':{k:cvar(dev[k]) for k in dev},'appliedToOrders':False}
        diagnostics['pbo']=clean(cpcv_pbo(pd.concat(development_returns,axis=1).dropna()))
        diagnostics['pbo']['note']='Diagnostic across fixed families/assets; not parameter-search-adjusted significance or forward proof.'
        try:
            from quantlab.regime.hmm import HMMRegime
            close=frames['BTCUSDT'].close;cut=int(len(close)*.7)
            hmm=HMMRegime(3).fit(close.iloc[:cut]);filtered=hmm.filter_probs(close)
            diagnostics['hmm']={'trainedUntil':close.index[cut-1].isoformat(),'filteredLatest':clean(filtered.iloc[-1].to_dict()),'appliedToOrders':False}
        except Exception as exc:diagnostics['hmm']={'available':False,'error':str(exc)[:120]}
        try:
            from quantlab.backtest.pairs import make_pair_df,engle_granger_p,run_pair_backtest
            pair=make_pair_df(frames['BTCUSDT'],frames['ETHUSDT']);cut=int(len(pair)*.7)
            diagnostics['pairs']={'developmentCointegrationP':engle_granger_p(pair.iloc[:cut]),'replay':'NOT_RUN',
              'reason':'Cointegration diagnostic only. Borrow/funding/execution assumptions unverified; no pair order adapter.'}
        except Exception as exc:diagnostics['pairs']={'available':False,'error':str(exc)[:120]}
        store.log_decision('tradeai-bridge','bounded_research',{'strategies':len(results),'liveOrders':False,'promotion':False})
        knowledge=[dict(r) for r in store.db.execute('SELECT id,source,title,text FROM docs')]
        report={'mode':'READ_ONLY_RESEARCH','at':int(time.time()*1000),'ordersAllowed':False,'promotionAllowed':False,
                'results':results,'learning':learning,'hypotheses':proposals,'diagnostics':clean(diagnostics),'knowledgeChunks':len(knowledge),
                'mainWallet':import_main_summary(),'chainValid':store.verify_chain(),
                'connections':{'strategies':'fixed defaults replayed','incubator':'candidate reports only; no autonomous runner',
                 'learning':'train-only diagnostic; no model promoted','factory':'genome hypotheses/card sharing only; no mutation/promotion',
                 'knowledge':'local lexical retrieval','risk':'research cap ~US$20; main limits untouched','llm':'existing TradeAI Qwen service retained',
                 'execution':'disabled','pairsCarryCrossSection':'source available; not executed without aligned data/actual funding'},
                'limitations':['Research simulator differs from primary paper engine; not a reconciled PnL comparison.',
                 '6 fixed families x 2 assets x 3 costs; final periods reused by periodic runs are diagnostics, not fresh validation.',
                 'No forced exploration, no synthetic funding, no live broker, no approval endpoint exposed.',
                 'MetaModel calibration/selection needs independent final evaluation before any use. No trained LLM.']}
        write('quantlab-knowledge.json',{'at':report['at'],'source':'USER_SUPPLIED_QUANTLAB','documents':clean(knowledge)})
        write('quantlab-report.json',clean(report));return report
    finally:store.db.close()

def write(name,data):
    FEED.mkdir(exist_ok=True);temp=FEED/(name+'.tmp');temp.write_text(json.dumps(data,ensure_ascii=False,allow_nan=False),'utf-8');os.replace(temp,FEED/name)

def service_health():
    checks={}
    for name,age in [('quantlab-signals.json',180),('technical-context.json',1200)]:
        try:
            r=json.loads((FEED/name).read_text('utf-8'));delta=time.time()*1000-r['at'];checks[name]=0<=delta<=age*1000
        except (OSError,ValueError,KeyError,TypeError):checks[name]=False
    return {'mode':'READ_ONLY_RESEARCH','ok':all(checks.values()),'checks':checks,'ordersAllowed':False,'promotionAllowed':False}

def forward_signals():
    """Fresh closed-bar signals only. Native Trade owns all demo orders/risk/persistence."""
    from quantlab.data.features import atr
    from challenger_policy import qualified_model
    while True:
        try:
            signals=[]
            try:challengers=json.loads((FEED/'quantlab-challengers.json').read_text('utf-8'))
            except (OSError,ValueError):challengers={}
            for symbol in ['BTCUSDT','ETHUSDT']:
                datasets={tf:public_frame(symbol,tf)[0].rename(columns=str.lower) for tf in ['4h','15m']}
                for name,cls in sorted(REGISTRY.items()):
                    tf='15m' if cls.kind=='day' else '4h';frame=datasets[tf];strategy=cls();original_sig=strategy.generate(frame).iloc[-1]
                    model=qualified_model(challengers,f'quantlab-{symbol}-{name}',time.time()*1000)
                    if model:strategy=cls(**model['params'])
                    sig=strategy.generate(frame).iloc[-1] if model else original_sig
                    a=float(atr(frame,14).iloc[-1]);price=float(frame.close.iloc[-1]);minutes=15 if tf=='15m' else 240
                    stop=100*float(sig['stop_atr'])*a/price;target=100*float(sig['tp_atr'])*a/price
                    protective=not math.isfinite(target)
                    if protective:target=max(.9,min(15,2*stop))
                    # An overlay is a new strategy version. Diagnostics alone never promote it.
                    risk_validation=None
                    try:
                        review=json.loads((FEED/'regime-research.json').read_text('utf-8'))
                        item=next((x for x in review.get('results',[]) if x.get('id')==f'quantlab-{symbol}-{name}'),None)
                        if review.get('promotionAllowed') is True and item and item.get('status')=='PASSED_CAUSAL_COST_STRESS' and 0<=time.time()*1000-review['at']<86400000:
                            risk_validation={'status':item['status'],'at':review['at']}
                    except (OSError,ValueError,KeyError,TypeError):
                        pass
                    signals.append({'id':f'quantlab-{symbol}-{name}','symbol':symbol,'strategy':name,'timeframe':tf,
                      'barCloseAt':int((frame.index[-1]+pd.Timedelta(minutes=minutes)).timestamp()*1000),
                      'side':int(sig['side']),'reference':price,'stopPct':stop,'targetPct':target,'protectiveTargetOverlay':protective,
                      'riskValidation':risk_validation,
                      'challengerVersion':model['version'] if model else None,
                      'originalSide':int(original_sig['side']),
                      'features':clean(entry_features(frame).iloc[-1].to_dict()),
                      'regime':'range' if name in ['bollinger_meanrev','vwap_reversion'] else 'trend'})
            write('quantlab-signals.json',clean({'at':int(time.time()*1000),'mode':'PAPER_CANDIDATE_SIGNALS','signals':signals,'liveOrders':False}))
        except Exception as exc:
            write('quantlab-signals-error.json',{'at':int(time.time()*1000),'error':str(exc)[:180]})
        time.sleep(60)

def serve():
    from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
    from urllib.parse import urlparse,parse_qs
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def do_POST(self):self.send_error(405,'Read-only bridge')
        def do_GET(self):
            url=urlparse(self.path)
            try:
                if url.path=='/health':out=service_health()
                elif url.path=='/status':out=json.loads((FEED/'quantlab-report.json').read_text('utf-8'))
                elif url.path=='/knowledge':
                    q=parse_qs(url.query).get('q',[''])[0][:500];s=store_open()
                    try:out={'source':'USER_SUPPLIED_QUANTLAB','results':clean(s.search_docs(q,5)),'ordersAllowed':False}
                    finally:s.db.close()
                else:self.send_error(404);return
                raw=json.dumps(clean(out),ensure_ascii=False,allow_nan=False).encode();self.send_response(503 if url.path=='/health' and not out['ok'] else 200);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
            except Exception:self.send_error(503,'Research snapshot unavailable')
    ThreadingHTTPServer((os.environ.get('QUANTLAB_API_HOST','127.0.0.1'),8788),Handler).serve_forever()

if __name__=='__main__':
    import argparse
    from runtime_lock import try_lock
    parser=argparse.ArgumentParser();parser.add_argument('--loop',action='store_true');args=parser.parse_args()
    FEED.mkdir(exist_ok=True);lock=open(FEED/'quantlab-bridge.lock','a+b');lock.seek(0);lock.write(b'0');lock.flush();lock.seek(0)
    try:try_lock(lock)
    except OSError:raise SystemExit(0)
    if args.loop:
        threading.Thread(target=serve,daemon=True).start()
        threading.Thread(target=forward_signals,daemon=True).start()
    while True:
        try:
            write('quantlab-status.json',{'at':int(time.time()*1000),'state':'running'})
            report=run_research();write('quantlab-status.json',{'at':report['at'],'state':'ready','strategies':len(report['results'])})
            print(json.dumps({'results':len(report['results']),'knowledgeChunks':report['knowledgeChunks'],'chainValid':report['chainValid']}),flush=True)
        except Exception as exc:
            write('quantlab-status.json',{'at':int(time.time()*1000),'state':'error','error':str(exc)[:250]})
            if not args.loop:raise
        if not args.loop:break
        time.sleep(21600 if (FEED/'quantlab-status.json').exists() and json.loads((FEED/'quantlab-status.json').read_text())['state']=='ready' else 300)
