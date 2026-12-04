import unittest
from hfs import hfs,combined
from inference_adapter import predict,MODELS
from benchmark_network import NUM
class TestHFME(unittest.TestCase):
    def setUp(self):
        self.m=dict(avgTime=60,retries=0,idleTime=0,backNav=0,dropOffRate=0)
        self.flow=dict.fromkeys(NUM,0); self.flow.update(proto='tcp',service='http',conn_state='SF')
    def test_zero(self): self.assertEqual(hfs(self.m,60),0)
    def test_full(self): self.assertEqual(hfs(dict(avgTime=120,retries=10,idleTime=60,backNav=5,dropOffRate=1),60),100)
    def test_weights(self):
        for k,v,w in [('avgTime',120,25),('retries',10,20),('idleTime',60,20),('backNav',5,15),('dropOffRate',1,20)]:
            self.assertAlmostEqual(hfs({**self.m,k:v},60),w)
    def test_missing(self): self.assertIsNone(hfs({},60)); self.assertIsNone(combined(50,None))
    def test_invalid(self):
        for v in [-1,float('nan'),float('inf'),True,'1']:
            with self.assertRaises(ValueError): hfs({**self.m,'retries':v},60)
        with self.assertRaises(ValueError): hfs({**self.m,'dropOffRate':1.1},60)
        with self.assertRaises(ValueError): hfs(self.m,0)
    def test_combined(self): self.assertEqual(combined(80,40),68)
    def test_models(self):
        for name in sorted(MODELS):
            a=predict(name,self.flow)
            self.assertTrue(0<=a['technical_ml_score']<=100)
            self.assertIsNone(a['combined_experimental_risk'])
            b=predict(name,self.flow,self.m,60)
            self.assertEqual(b['combined_experimental_risk'],combined(a['technical_ml_score'],0))
    def test_validation(self):
        for x in [{'label':1}, {**self.flow,'duration':-1}, {**self.flow,'duration':float('nan')}, {**self.flow,'proto':None}]:
            with self.assertRaises(ValueError): predict('ton_logistic',x)
        with self.assertRaises(ValueError): predict('../not_a_model',self.flow)
    def test_unknown_category(self):
        self.assertIn('proto',predict('ton_logistic',{**self.flow,'proto':'unseen'})['unknown_categories'])
    def test_missing_numeric(self):
        self.assertIn('duration',predict('ton_logistic',{**self.flow,'duration':None})['missing_numeric'])
if __name__=='__main__': unittest.main()
