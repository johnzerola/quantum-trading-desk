import unittest
import numpy as np
import pandas as pd
from regime_research import indicators,replay,quantum_comparison

class RegimeResearchTests(unittest.TestCase):
    def frame(self):
        n=300;c=100+np.sin(np.arange(n)/7)
        return pd.DataFrame(dict(open=c,high=c+.5,low=c-.5,close=c,volume=np.ones(n)*100),index=pd.date_range('2026-01-01',periods=n,freq='4h',tz='UTC'))
    def test_rsi_macd_prefix_is_causal(self):
        f=self.frame();np.testing.assert_array_equal(indicators(f)[:200],indicators(f.iloc[:200]))
    def test_no_signal_never_manufactures_trades(self):
        f=self.frame();r=replay(f,np.zeros(len(f)),np.ones(len(f))*2,np.ones(len(f))*4,100,300)
        self.assertEqual(r['trades'],0);self.assertEqual(r['netUsd'],0)
    def test_quantum_result_is_simulation_with_exact_upper_bound(self):
        q=quantum_comparison(np.array([.1,-.1,.05]),np.eye(3)*.01)
        self.assertLessEqual(q['qaoaExpectation'],q['exactObjective']+1e-12)
        self.assertFalse(q['hardwareQuantum']);self.assertFalse(q['executionAuthority'])
    def test_larger_fees_reduce_same_flat_round_trip(self):
        f=self.frame();f.loc[:,'open']=100.;f.loc[:,'close']=100.;f.loc[:,'high']=100.5;f.loc[:,'low']=99.5
        side=np.ones(len(f));stop=np.ones(len(f))*2;target=np.ones(len(f))*4
        a=replay(f,side,stop,target,100,160,1);b=replay(f,side,stop,target,100,160,2)
        self.assertGreater(a['trades'],0);self.assertLess(b['netUsd'],a['netUsd'])

if __name__=='__main__':unittest.main()
