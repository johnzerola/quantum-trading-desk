"""Native event replay connectivity proof, intentionally without an order executor."""
def replay_check(dataframe):
    import nautilus_trader
    from nautilus_trader.backtest.engine import BacktestEngine
    from nautilus_trader.config import BacktestEngineConfig, LoggingConfig
    from nautilus_trader.model.data import BarType, Bar
    from nautilus_trader.model.enums import AccountType, OmsType
    from nautilus_trader.model.identifiers import Venue
    from nautilus_trader.model.objects import Money
    from nautilus_trader.model.currencies import USDT
    from nautilus_trader.test_kit.providers import TestInstrumentProvider
    from nautilus_trader.trading.strategy import Strategy
    instrument=TestInstrumentProvider.btcusdt_binance()
    bar_type=BarType.from_str(f'{instrument.id}-4-HOUR-LAST-EXTERNAL')
    frame=dataframe[['Open','High','Low','Close','Volume']].rename(columns=str.lower).copy()
    # Candle data become observable at close, not at the opening timestamp.
    import pandas as pd
    frame.index=frame.index+pd.Timedelta(hours=4)
    # Explicit model objects avoid pandas Copy-on-Write buffers being read-only in Cython wranglers.
    bars=[Bar(bar_type=bar_type,open=instrument.make_price(float(row.open)),
              high=instrument.make_price(float(row.high)),low=instrument.make_price(float(row.low)),
              close=instrument.make_price(float(row.close)),volume=instrument.make_qty(float(row.volume)),
              ts_event=int(at.value),ts_init=int(at.value)) for at,row in frame.iterrows()]
    class Observer(Strategy):
        def __init__(self):super().__init__();self.observed=0;self.last_ts=0
        def on_start(self):self.subscribe_bars(bar_type)
        def on_bar(self,bar):
            if bar.ts_event<self.last_ts:raise ValueError('Non-monotonic native replay')
            self.observed+=1;self.last_ts=bar.ts_event
    engine=BacktestEngine(config=BacktestEngineConfig(logging=LoggingConfig(log_level='ERROR')))
    try:
        engine.add_venue(venue=Venue('BINANCE'),oms_type=OmsType.NETTING,account_type=AccountType.CASH,
                         base_currency=None,starting_balances=[Money(10000,USDT)])
        engine.add_instrument(instrument);engine.add_data(bars);observer=Observer();engine.add_strategy(observer);engine.run()
        return {'engine':'nautilus_trader','version':nautilus_trader.__version__,'mode':'EVENT_REPLAY_CHECK',
                'barsExpected':len(bars),'barsObserved':observer.observed,'passed':len(bars)==observer.observed,
                'ordersAllowed':False,'limitations':'BTC spot fixture, no order submission. Proves event replay; not execution/PnL equivalence.'}
    finally:engine.dispose()
