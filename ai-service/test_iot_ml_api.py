"""Integration test of the actual FastAPI application, without runtime background jobs."""
import os, unittest
from fastapi.testclient import TestClient
from main import app
from iot_ml import MODEL
class TestMLAPI(unittest.TestCase):
 def setUp(self):
  os.environ['AI_INTERNAL_API_KEY']='test-only-key'
  self.client=TestClient(app)
  self.headers={'X-HFME-AI-Key':'test-only-key'}
  self.flow={k:0 for k in MODEL['numeric']}
  self.flow.update(proto='tcp',service='http',conn_state='SF')
 def tearDown(self):
  self.client.close()
 def test_auth(self):
  self.assertEqual(self.client.post('/iot/ml/predict',json={'flow':self.flow}).status_code,401)
 def test_valid(self):
  r=self.client.post('/iot/ml/predict',headers=self.headers,json={'flow':self.flow})
  self.assertEqual(r.status_code,200); self.assertIsNone(r.json()['hfs'])
 def test_invalid(self):
  r=self.client.post('/iot/ml/predict',headers=self.headers,json={'flow':{**self.flow,'duration':-1}})
  self.assertEqual(r.status_code,422)
 def test_fusion(self):
  r=self.client.post('/iot/ml/predict',headers=self.headers,json={'flow':self.flow,'workflow':{'avgTime':120,'retries':10,'idleTime':60,'backNav':5,'dropOffRate':1},'expected_time':60,'workflow_source':'simulated'})
  self.assertEqual(r.status_code,200); b=r.json();self.assertEqual(b['hfs'],100);self.assertEqual(b['hfs_source'],'simulated');self.assertEqual(b['combined_experimental_risk'],round(.7*b['technical_ml_score']+30,2))
if __name__=='__main__':unittest.main()
