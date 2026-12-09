import unittest
from local_research_services import validate_answer

class ValidationTests(unittest.TestCase):
    def answer(self):
        return {k:dict(explanation=k+': confirmar o fato na fonte original.', evidenceIds=['x'], abstain=False) for k in ['bullish','bearish','risk']}
    def test_grounded(self):
        self.assertTrue(validate_answer(self.answer(), {'x'}))
    def test_fabricated(self):
        self.assertFalse(validate_answer(self.answer(), {'other'}))
    def test_placeholder_and_duplicates(self):
        value=self.answer();value['risk']['explanation']='Máximo 100 caracteres'
        self.assertFalse(validate_answer(value, {'x'}))
        value=self.answer();value['risk']['evidenceIds']=['x','x']
        self.assertFalse(validate_answer(value, {'x'}))
    def test_non_cited_and_bad_schema(self):
        value=self.answer();value['risk']['evidenceIds']=[]
        self.assertFalse(validate_answer(value, {'x'}))
        value['risk']['abstain']=True
        self.assertTrue(validate_answer(value, {'x'}))
        value['tool']='buy'
        self.assertFalse(validate_answer(value, {'x'}))

if __name__=='__main__':
    unittest.main()
