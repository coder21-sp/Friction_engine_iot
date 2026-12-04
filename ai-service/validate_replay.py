"""Run held-out IoT-23 sample through the real API; export separate technical and simulated-HFS replay."""
import argparse, hashlib, json, os, random
from datetime import datetime, timezone
from pathlib import Path
from fastapi.testclient import TestClient
from main import app
from iot_ml import MODEL
def run(data,out):
    rows=[]
    for capture in ('21','34','44'):
        for i,line in enumerate((data/f'{capture}.log').open()):
            if line.startswith('#'):continue
            a=line.rstrip('\n').split('\t')
            if len(a)==21:a=a[:20]+a[-1].split()
            if len(a)!=23 or a[21] not in ('Benign','Malicious'):raise ValueError('Unexpected Zeek row')
            flow={k:(None if a[j]=='-' else float(a[j])) for k,j in zip(MODEL['numeric'],[8,9,10,14,16,17,18,19])}
            flow.update(dict(zip(MODEL['categorical'],[a[6],a[7],a[11]])))
            rows.append((capture,i,a,flow))
    rng=random.Random(42)
    sample=rng.sample([r for r in rows if r[2][21]=='Benign'],100)+rng.sample([r for r in rows if r[2][21]=='Malicious'],100)
    sample.sort(key=lambda r:float(r[2][0]))
    os.environ['AI_INTERNAL_API_KEY']='local-validation-only'
    headers={'X-HFME-AI-Key':'local-validation-only'}
    technical=[]; demo=[]; counts=dict(tp=0,tn=0,fp=0,fn=0)
    with TestClient(app) as client:
        for capture,i,a,flow in sample:
            body={'flow':flow}
            response=client.post('/iot/ml/predict',headers=headers,json=body);response.raise_for_status();v=response.json()
            assert v['hfs'] is None and v['combined_experimental_risk'] is None
            label='benign' if a[21]=='Benign' else 'attack'
            pred='attack' if v['technical_ml_score']>=50 else 'benign'
            counts[('t' if label==pred else 'f')+('p' if pred=='attack' else 'n')]+=1
            row=dict(event_id=f'iot23-{capture}-{i}',timestamp=datetime.fromtimestamp(float(a[0]),timezone.utc).isoformat(),device_id=f'capture-{capture}-'+hashlib.sha256(a[2].encode()).hexdigest()[:10],event_type='network_connection',label=label,technical_threat_score=v['technical_ml_score'],ml_prediction=pred,model_id=v['model'],source='IoT-23 real network records',hfs_source='not_available',human_friction_score=None,combined_risk_score=None)
            technical.append(row)
            # Constant synthetic workflow independent of labels: for UI functionality only.
            s=client.post('/iot/ml/predict',headers=headers,json={**body,'workflow':dict(avgTime=75,retries=2,idleTime=12,backNav=1,dropOffRate=.1),'expected_time':60,'workflow_source':'simulated'});s.raise_for_status();q=s.json()
            demo.append({**row,'event_type':'network_connection (simulated workflow HFS)','hfs_source':'simulated','human_friction_score':q['hfs'],'combined_risk_score':q['combined_experimental_risk']})
    out.mkdir(parents=True,exist_ok=True)
    for name,values in [('iot23_technical_only',technical),('iot23_demo_SIMULATED_HFS',demo)]:
        (out/f'{name}.json').write_text(json.dumps(values,indent=2))
    result={'sample':200,'captures':['21','34','44'],'sampling':'100 benign and 100 attack, seed 42; not full holdout metrics','counts':counts,'accuracy':(counts['tp']+counts['tn'])/200,'hfs':'not measured; simulated fixed workflow only for the separate demo file'}
    (out/'replay_validation.json').write_text(json.dumps(result,indent=2));print(result)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('data',type=Path);p.add_argument('out',type=Path);a=p.parse_args();run(a.data,a.out)
