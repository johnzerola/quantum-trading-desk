import unittest,tempfile,hashlib
from pathlib import Path
from research_metrics import trade_diagnostics,observed_drawdown,chronological_split,fit_return_context,dated_risk_note
from vendor.vibe_trading.frozen_input import read_frozen_input
class ResearchTests(unittest.TestCase):
    def test_inference_never_changes_fitted_parameters(self):
        train=[{'at':i,'close':100+i} for i in range(50)]
        a=fit_return_context(train,[{'at':i,'close':200+i} for i in range(80,90)])
        b=fit_return_context(train,[{'at':i,'close':20000+i} for i in range(80,90)])
        self.assertEqual((a['mean'],a['std']),(b['mean'],b['std']))
        self.assertFalse(a['inferenceRefit'])
        with self.assertRaises(ValueError):fit_return_context(train,train)
    def test_memory_has_date_and_does_not_invent_loss_explanations(self):
        note=dated_risk_note('test',[],123)
        self.assertEqual(note['at'],123);self.assertFalse(note['sufficientForComparativeResearch'])
        self.assertFalse(note['executionAuthority']);self.assertIn('Unknown',note['causalExplanation'])
    def test_temporal_partition_is_disjoint_and_embargoed(self):
        rows=[{'at':i} for i in range(1000)];r=chronological_split(rows,embargo_bars=120)
        self.assertEqual(r['train']['lastAt'],599);self.assertEqual(r['validation']['firstAt'],720);self.assertEqual(r['final']['firstAt'],920)
        with self.assertRaises(ValueError):chronological_split([{'at':1},{'at':1}])
        with self.assertRaises(ValueError):chronological_split(rows[:10],embargo_bars=120)
    def test_frozen_file_detects_tamper_and_escape(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);(p/'a').write_bytes(b'known');e={'path':'a','sha256':hashlib.sha256(b'known').hexdigest()}
            self.assertEqual(read_frozen_input(p,e,'test'),b'known')
            (p/'a').write_bytes(b'changed')
            with self.assertRaises(ValueError):read_frozen_input(p,e,'test')
            with self.assertRaises(ValueError):read_frozen_input(p,{'path':'../outside'},'test')
    def test_net_streaks_direction_and_fees(self):
        rows=[dict(id=str(i),status='closed',side='LONG' if i<2 else 'SHORT',entry=100,exit=101 if i==0 else 99,quantity=1,feeIn=.1,feeOut=.1,openedAt=i*1000,closedAt=i*1000+60000) for i in range(3)]
        r=trade_diagnostics(rows);self.assertAlmostEqual(r['netUsd'],.4);self.assertAlmostEqual(r['feesUsd'],.6);self.assertEqual(r['wins'],2);self.assertEqual(r['bySide']['SHORT']['trades'],1)
    def test_equity_gaps_not_hidden_and_initial_loss_not_reset(self):
        r=observed_drawdown([{'at':0,'equity':100},{'at':60000,'equity':90},{'at':300000,'equity':95}])
        self.assertAlmostEqual(r['maxDrawdownPct'],10);self.assertFalse(r['complete']);self.assertEqual(r['troughAt'],60000)
        self.assertIsNone(observed_drawdown([])['maxDrawdownPct'])
    def test_invalid_equity_rejected(self):
        with self.assertRaises(ValueError):observed_drawdown([{'at':0,'equity':float('nan')}])
if __name__=='__main__':unittest.main()
