import unittest
from iot_ml import MODEL,predict
class Tests(unittest.TestCase):
    def setUp(self):
        self.flow={k:0 for k in MODEL['numeric']}
        self.flow.update(proto='tcp',service='http',conn_state='SF')
    def test_missing_hfs(self):
        r=predict(self.flow);self.assertIsNone(r['hfs']);self.assertIsNone(r['combined_experimental_risk'])
    def test_measured(self):
        r=predict(self.flow,dict(avgTime=120,retries=10,idleTime=60,backNav=5,dropOffRate=1),60,'measured')
        self.assertEqual(r['hfs'],100);self.assertAlmostEqual(r['combined_experimental_risk'],round(.7*r['technical_ml_score']+30,2))
    def test_reject(self):
        with self.assertRaises(ValueError):predict({**self.flow,'duration':-1})
        with self.assertRaises(ValueError):predict({**self.flow,'label':1})
        with self.assertRaises(ValueError):predict(self.flow,{},60)
    def test_explanation(self):
        import math
        r=predict(self.flow);z=r['logit_intercept']+sum(r['logit_contributions'].values())
        self.assertAlmostEqual(r['technical_ml_score'],100/(1+math.exp(-z)))
if __name__=='__main__':unittest.main()
