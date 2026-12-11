import unittest,numpy as np,pandas as pd
from replay_reconcile import reconcile
from replay_contract import exit_levels
from regime_research import replay
class ReplayTests(unittest.TestCase):
    def frame(self):
        n=100;c=100+np.sin(np.arange(n)/3)*2
        return pd.DataFrame({'open':c,'high':c+1,'low':c-1,'close':c,'volume':100},index=pd.date_range('2026-01-01',periods=n,freq='4h',tz='UTC'))
    def test_long_short_and_cost_stress_reconcile(self):
        f=self.frame();side=np.where(np.arange(len(f))%20<10,1,-1)
        for m in [1,2,3]:
            r=reconcile(f,side,np.ones(len(f)),np.ones(len(f))*4,20,len(f),m,max_bars=6)
            self.assertEqual(r['status'],'MATCH',r);self.assertGreater(r['trades'],0)
    def test_net_levels_match_demo_fee_slippage(self):
        for s in [-1,1]:
            sl,tp=exit_levels(100,s,1,2,.001,.0005)
            for raw,want in [(sl,-.01),(tp,.02)]:
                fill=raw*(1-s*.0005);net=(fill-100)*s-100*.001-fill*.001
                self.assertAlmostEqual(net/100,want)
    def test_no_signal_no_trades(self):
        f=self.frame();r=reconcile(f,np.zeros(len(f)),np.ones(len(f))*2,np.ones(len(f))*4,20,len(f))
        self.assertEqual(r['trades'],0);self.assertEqual(r['status'],'MATCH')
    def test_five_dollar_floor_never_increases_stop_risk_budget(self):
        f=self.frame();r=reconcile(f,np.ones(len(f)),np.ones(len(f))*2,np.ones(len(f))*4,20,len(f))
        self.assertEqual(r['status'],'MATCH');self.assertEqual(r['trades'],0)
    def test_open_exit_precedes_intra_bar_stop_and_ambiguous_stop_is_adverse(self):
        f=self.frame();side=np.ones(len(f));side[21]=0;f.iloc[22,f.columns.get_loc('low')]=1
        r=reconcile(f,side,np.ones(len(f))*2,np.ones(len(f))*4,20,24)
        self.assertEqual(r['status'],'MATCH',r)
    def test_scheduled_exit_uses_open_not_later_low(self):
        f=self.frame();f.loc[:,'open']=100.;f.loc[:,'close']=100.;f.loc[:,'high']=100.1;f.loc[:,'low']=99.9
        side=np.zeros(len(f));side[19]=1;f.iloc[21,f.columns.get_loc('low')]=1
        r=replay(f,side,np.ones(len(f))*10,np.ones(len(f))*10,20,22)
        self.assertEqual(r['events'][0]['exitBar'],21)
        self.assertAlmostEqual(r['events'][0]['exit'],100*(1-.0005))
    def test_ambiguous_entry_candle_is_loss_and_stop_gap_is_not_filled_at_stop(self):
        f=self.frame();f.loc[:,'open']=100.;f.loc[:,'close']=100.;f.loc[:,'high']=101.;f.loc[:,'low']=99.
        side=np.ones(len(f));sa=np.ones(len(f));ta=np.ones(len(f))
        f.iloc[20,f.columns.get_loc('high')]=110;f.iloc[20,f.columns.get_loc('low')]=90
        r=replay(f,side,sa,ta,20,21);self.assertLess(r['pnls'][0],0)
        f.iloc[20,f.columns.get_loc('high')]=100.1;f.iloc[20,f.columns.get_loc('low')]=99.9
        f.iloc[21,f.columns.get_loc('open')]=90
        r=replay(f,side,sa,ta,20,22);self.assertAlmostEqual(r['events'][0]['exit'],90*(1-.0005))
if __name__=='__main__':unittest.main()
