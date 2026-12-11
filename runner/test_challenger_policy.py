import unittest
from replay_contract import VERSION
from challenger_policy import VARIANTS,allowed_params,qualifies,qualified_model,qualification_blockers
class ChallengerTests(unittest.TestCase):
    def test_waiting_cannot_repair_failed_frozen_development(self):
        reasons=qualification_blockers({'trades':3,'netUsd':-1},{'trades':100,'netUsd':10},{'trades':100,'netUsd':9},{'netUsd':0},.1,100)
        self.assertIn('DEVELOPMENT_SAMPLE_TOO_SMALL',reasons);self.assertIn('DEVELOPMENT_NOT_PROFITABLE',reasons)
        self.assertNotIn('WAITING_NEW_CLOSED_BARS',reasons)
    def test_catalogue_is_bounded(self):
        self.assertEqual(len(VARIANTS),6);self.assertTrue(all(len(v)==2 for v in VARIANTS.values()))
        self.assertFalse(allowed_params('orb_day',{'arbitrary':1}))
    def test_qualification_requires_more_than_baseline_and_stress(self):
        good={'trades':30,'netUsd':1.}
        self.assertTrue(qualifies(good,good,good,{'netUsd':0},.01))
        for bad in [{'trades':29,'netUsd':1},{'trades':30,'netUsd':-1},{'trades':30,'netUsd':float('nan')}]:
            self.assertFalse(qualifies(good,bad,good,{'netUsd':0},.01))
        self.assertFalse(qualifies(good,good,good,{'netUsd':2},.01))
        self.assertFalse(qualifies(good,good,good,{'netUsd':0},-.01))
    def test_model_gate_never_accepts_unvalidated_or_expired_parameters(self):
        good={'trades':30,'netUsd':1.};m={'replayVersion':VERSION,'id':'test','status':'QUALIFIED_PAPER','causal':True,'strategy':'orb_day','params':VARIANTS['orb_day'][0],'expiresAt':2000,'version':'a'*64,'validation':good,'prospectiveFinal':good,'stressedFinal':good,'baseline':{'netUsd':0},'bootstrapLower':.01}
        r={'mode':'QUANTLAB_CHALLENGERS','liveOrders':False,'at':1000,'models':[m]}
        self.assertIsNotNone(qualified_model(r,'test',1000));self.assertIsNone(qualified_model(r,'test',2001))
        m['replayVersion']='legacy';self.assertIsNone(qualified_model(r,'test',1000));m['replayVersion']=VERSION
        m['params']={'arbitrary':1};self.assertIsNone(qualified_model(r,'test',1000))
if __name__=='__main__':unittest.main()
