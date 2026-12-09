"""Native Freqtrade strategy-interface check. No exchange, API keys or trade process."""
import sys,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'work/engine-libs'))
from freqtrade.strategy import IStrategy
from quant_engine import features,signals

class QuantTrend4h(IStrategy):
    INTERFACE_VERSION=3
    timeframe='4h'
    can_short=False
    startup_candle_count=201
    stoploss=-.05
    minimal_roi={'0':.10}
    # These fixed framework defaults are NOT the research simulator's ATR brackets.
    # This adapter checks indicator/entry interface only, not native execution equivalence.
    def populate_indicators(self,dataframe,metadata):
        rows=[[int(t.timestamp()*1000),r.open,r.high,r.low,r.close,r.volume] for t,r in dataframe.set_index('date').iterrows()]
        calculated=features(rows)
        for name in ['ema20','ema50','ema200','rsi','adx','atr','atrPct','volumeRatio','macd','macdSignal']:
            dataframe[name]=calculated[name].to_numpy()
        return dataframe
    def populate_entry_trend(self,dataframe,metadata):
        d=dataframe.rename(columns={x:x.capitalize() for x in ['open','high','low','close','volume']})
        entry,_=signals(d,'trend',20,.8)
        dataframe['enter_long']=entry.astype(int);dataframe['enter_tag']='quant-regime-v1'
        return dataframe
    def populate_exit_trend(self,dataframe,metadata):
        dataframe['exit_long']=((dataframe.close<dataframe.ema50)|(dataframe.rsi>80)).astype(int)
        return dataframe

def check(dataframe):
    import freqtrade
    adapter=QuantTrend4h({})
    frame=dataframe.reset_index().rename(columns={'time':'date','index':'date','Open':'open','High':'high','Low':'low','Close':'close','Volume':'volume'})
    # Keep only raw columns; the adapter must recompute all indicators.
    frame=frame[['date','open','high','low','close','volume']]
    frame=adapter.populate_indicators(frame,{'pair':'BTC/USDT'})
    frame=adapter.populate_entry_trend(frame,{'pair':'BTC/USDT'})
    frame=adapter.populate_exit_trend(frame,{'pair':'BTC/USDT'})
    expected,_=signals(dataframe,'trend',20,.8)
    return {'engine':'freqtrade','version':freqtrade.__version__,'mode':'STRATEGY_INTERFACE_CHECK',
            'bars':len(frame),'matchingEntries':bool((frame.enter_long.to_numpy()==expected.astype(int)).all()),
            'entrySignals':int(frame.enter_long.sum()),'ordersAllowed':False,
            'limitations':'Native indicator/entry adapter only; no full Freqtrade backtest, exchange or ATR bracket equivalence.'}
