import unittest
from strategy_evidence import net_pnl, sample_stats, journal_coverage, build_report, rotation_review

def op(i=0, side='LONG', exit=102):
    return dict(id=str(i), agentId='candidate', strategyId='momentum', status='closed',
                entry=100, exit=exit, quantity=1, side=side, feeIn=.1, feeOut=.1,
                openedAt=i*1000, closedAt=i*1000+500)

class EvidenceTests(unittest.TestCase):
    def test_net_costs_both_sides(self):
        self.assertAlmostEqual(net_pnl(op()), 1.8)
        self.assertAlmostEqual(net_pnl(op(side='SHORT', exit=98)), 1.8)
    def test_invalid_finance_fails_closed(self):
        with self.assertRaises(ValueError): net_pnl(op(exit=float('nan')))
    def test_no_sample_not_zero_profit_strategy(self):
        self.assertEqual(sample_stats([])['status'], 'NO_CLOSED_SAMPLE')
    def test_bootstrap_reproducible_and_insufficient(self):
        ops=[op(i, exit=101 if i%2 else 99) for i in range(10)]
        a=sample_stats(ops, 200);self.assertEqual(a, sample_stats(ops, 200))
        self.assertEqual(a['status'], 'INSUFFICIENT_SAMPLE')
        self.assertLess(a['stressedNetDoubleRecordedFeesUsd'], a['netUsd'])
    def test_many_wins_never_automatically_promote(self):
        self.assertFalse(sample_stats([op(i) for i in range(35)], 100)['automaticPromotion'])
    def test_coverage_deduplicates_and_rejects_unhealthy(self):
        now=86400000;rows=[dict(at=t,state='healthy',available=True) for t in range(0,now+1,60000)]
        self.assertTrue(journal_coverage(rows+rows,now)['healthy24hEvidence'])
        rows[20]['state']='error'
        self.assertFalse(journal_coverage(rows,now)['healthy24hEvidence'])
    def test_gap_and_missing_edges_are_not_24h(self):
        self.assertFalse(journal_coverage([dict(at=86400000,state='healthy',available=True)],86400000)['healthy24hEvidence'])
    def test_ledger_adjustment_preserved(self):
        s=dict(mode='PAPER_ONLY',operations=[op()],account=dict(realized=.8,recoveryAdjustmentUsd=-1))
        r=build_report(s,{},dict(lastRunAt=1000,startedAt=0),[],1000,100)
        self.assertTrue(r['reconciles']);self.assertIsNone(r['drawdown']['observedMaximumPct'])
    def test_live_snapshot_and_duplicates_rejected(self):
        with self.assertRaises(ValueError):build_report(dict(mode='LIVE'),{},{},[],0)
        with self.assertRaises(ValueError):build_report(dict(mode='PAPER_ONLY',operations=[op(),op()]),{},{},[],0)
    def test_rotation_counts_latest_losses_preserves_open(self):
        ops=[op(i, exit=99) for i in range(3)]
        opened=op(4);opened['status']='open';ops.append(opened)
        r=rotation_review(ops,['candidate'])[0]
        self.assertTrue(r['reviewBeforeNextEntry']);self.assertTrue(r['preserveExistingPositions'])
        self.assertIsNone(r['replacement']);self.assertFalse(r['automaticChange'])
        ops.append(op(5));self.assertEqual(rotation_review(ops,['candidate'])[0]['consecutiveNetLosses'],0)
    def test_rotation_enforces_five_unique_seats(self):
        with self.assertRaises(ValueError):rotation_review([],list('abcdef'))
        with self.assertRaises(ValueError):rotation_review([],['a','a'])
    def test_technical_round_trip_not_counted_as_strategy_evidence(self):
        o=op();o['strategyId']='technical-round-trip-v1'
        s=dict(mode='PAPER_ONLY',operations=[o],account=dict(realized=1.8))
        r=build_report(s,{},dict(lastRunAt=1000,startedAt=0),[],1000,100)
        self.assertTrue(r['reconciles']);self.assertEqual(r['strategies'],[])
        self.assertEqual(r['technicalTestsExcludedFromStrategyStats'],1)
        self.assertEqual(r['activity']['strategyEntries24h'],0)
        self.assertTrue(r['activity']['noStrategyEntryOver24h'])

if __name__ == '__main__':unittest.main()
