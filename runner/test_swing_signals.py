import unittest,numpy as np,pandas as pd
from swing_signals import generate_swing
class SwingTests(unittest.TestCase):
    def frames(self):
        idx=pd.date_range('2026-01-01',periods=300,freq='h',tz='UTC');c=100+np.arange(300)*.1
        f=pd.DataFrame({'open':c,'high':c+.2,'low':c-.2,'close':c,'volume':100},index=idx)
        end=idx[-1]+pd.Timedelta(hours=1);ci=pd.date_range(end-pd.Timedelta(minutes=15*100),periods=100,freq='15min');v=np.linspace(110,130,100)
        confirm=pd.DataFrame({'close':v},index=ci);return f,confirm,int(end.timestamp()*1000)
    def test_closed_trend_and_loss_budget(self):
        f,c,now=self.frames();r=generate_swing(f,c,'trend-long','BTCUSDT',now)
        self.assertTrue(r['entry']);self.assertLessEqual(r['notionalUsd'],5);self.assertLessEqual(r['notionalUsd']*(r['stopPct']+.3)/100,.2)
        self.assertFalse(generate_swing(f,c,'trend-short','BTCUSDT',now)['entry'])
    def test_future_or_stale_candle_refused(self):
        f,c,now=self.frames()
        for t in [now-1,now+7200000]:
            with self.assertRaises(ValueError):generate_swing(f,c,'trend-long','BTCUSDT',t)
    def test_wide_atr_stop_is_refused_not_clipped(self):
        f,c,now=self.frames();f['high']+=20;f['low']-=20
        r=generate_swing(f,c,'trend-long','BTCUSDT',now);self.assertFalse(r['entry']);self.assertGreater(r['stopPct'],5)
if __name__=='__main__':unittest.main()
