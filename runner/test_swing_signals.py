import unittest,numpy as np,pandas as pd
import json,time
from unittest.mock import patch
from swing_signals import generate_swing
class SwingTests(unittest.TestCase):
    def test_public_feed_accepts_pandas_microsecond_index_without_skipping_gap_check(self):
        from swing_io import public_frame
        now=int(time.time()*1000);base=(now//3600000-801)*3600000
        rows=[[base+i*3600000,'100','101','99','100','10',base+(i+1)*3600000-1] for i in range(800)]
        class Response:
            def __enter__(self):return self
            def __exit__(self,*args):pass
            def read(self):return json.dumps(rows).encode()
        with patch('swing_io.urllib.request.urlopen',return_value=Response()):
            frame,_=public_frame('BTCUSDT','1h');self.assertEqual(len(frame),800)
            rows[10][0]+=60000
            with self.assertRaises(ValueError):public_frame('BTCUSDT','1h')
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
