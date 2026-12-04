"""Offline, explicitly experimental adapter. No uploads or live actions."""
from pathlib import Path
from functools import lru_cache
import math
import joblib
import pandas as pd
import sklearn
from hfs import hfs,combined
from benchmark_network import NUM,CAT,FEATURES
ROOT=Path(__file__).resolve().parent
MODELS={f'{d}_{m}' for d in ('ton','iot23') for m in ('logistic','random_forest','gradient_boosting')}
@lru_cache(maxsize=8)
def load_model(model_id):
    if model_id not in MODELS: raise ValueError('Unknown model')
    if sklearn.__version__!='1.8.0': raise RuntimeError('Use the pinned training version of scikit-learn')
    # Never deserialize an artifact supplied by an API caller.
    return joblib.load(ROOT/'output'/f'{model_id}.joblib')
def predict(model_id,flow,workflow=None,expected_time=None):
    if not isinstance(flow,dict) or set(flow)!=set(FEATURES): raise ValueError('Exact 11-feature network schema required')
    for k in NUM:
        v=flow[k]
        if v is not None and (isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v) or v<0):
            raise ValueError(f'Invalid {k}')
    if all(flow[k] is None for k in NUM): raise ValueError('Missing all numeric observations')
    for k in CAT:
        if not isinstance(flow[k],str) or not flow[k] or len(flow[k])>100: raise ValueError(f'Invalid {k}')
    m=load_model(model_id)
    frame=pd.DataFrame([flow],columns=FEATURES)
    for k in NUM: frame[k]=pd.to_numeric(frame[k],errors='raise').astype(float)
    categories=m.steps[0][1].named_transformers_['cat'].categories_
    unseen=[k for k,levels in zip(CAT,categories) if flow[k] not in levels]
    technical=float(m.predict_proba(frame)[0,1])*100
    human=hfs(workflow or {},expected_time)
    return {'model_id':model_id,'technical_ml_score':technical,
            'score_type':'uncalibrated model score, not a risk probability',
            'hfs':human,'combined_experimental_risk':combined(technical,human),
            'hfs_status':'not_available' if human is None else 'measured_inputs_supplied',
            'unknown_categories':unseen,'missing_numeric':[k for k in NUM if flow[k] is None],
            'experimental':True}
