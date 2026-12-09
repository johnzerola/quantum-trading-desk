import unittest
import numpy as np
from quant_engine import features, signals, simulate

def fixture():
    return [[1600000000000+i*14400000,100+i*.02,101+i*.02,99+i*.02,100.2+i*.02,100+(i%11)] for i in range(999)]

class QuantTests(unittest.TestCase):
    def test_prefix_invariance(self):
        d=features(fixture());prefix=features(fixture()[:850])
        for name in ['trend','breakout','pullback']:
            a,b=signals(d,name),signals(prefix,name)
            np.testing.assert_array_equal(a[0][:850],b[0]);np.testing.assert_array_equal(a[1][:850],b[1])
        for name in ['ema200','rsi','adx','atr','volumeRatio','macd']:
            np.testing.assert_allclose(d[name].iloc[:850],prefix[name],equal_nan=True)
    def test_invalid_data(self):
        rows=fixture();rows[500][0]=rows[499][0]
        with self.assertRaises(ValueError):features(rows)
    def test_costs_and_causal_entries(self):
        d=features(fixture());p={'family':'trend','adx':18,'volume':.8}
        low=simulate(d,p,300,999,1);high=simulate(d,p,300,999,3)
        self.assertTrue(all(t['entryBar']>=300 and t['exitBar']>=t['entryBar'] for t in low['trades']))
        self.assertTrue(np.isfinite(low['netUsd']));self.assertLessEqual(high['netUsd'],low['netUsd']+1e-9)
    def test_final_changes_do_not_change_training(self):
        rows=fixture();d=features(rows);p={'family':'trend','adx':18,'volume':.8}
        for row in rows[800:]:
            for i in range(1,5):row[i]*=2
        changed=features(rows)
        self.assertEqual(simulate(d,p,201,600),simulate(changed,p,201,600))

if __name__=='__main__':unittest.main()
