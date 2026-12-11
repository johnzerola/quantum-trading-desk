import unittest,numpy as np
from gpu_scenarios import validate,cpu_paths
class ScenariosTests(unittest.TestCase):
    def test_budget_bounds(self):
        validate(100000,256)
        for args in [(100001,64),(10,64),(1000,257)]:
            with self.assertRaises(ValueError):validate(*args)
    def test_compound_drawdown_and_flat_paths(self):
        net,dd=cpu_paths(np.array([[.1,-.1],[0.,0.]]))
        self.assertAlmostEqual(net[0],-.01);self.assertAlmostEqual(dd[0],.1);self.assertEqual(net[1],0);self.assertEqual(dd[1],0)
if __name__=='__main__':unittest.main()
