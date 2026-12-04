"""Experimental portable inference; never executes serialized model objects."""
import json, math
from pathlib import Path
from iot_ml_hfs import hfs, combined
MODEL=json.loads(Path(__file__).with_name('iot_ml_model.json').read_text())
def predict(flow, workflow=None, expected_time=None, workflow_source=None):
    m=MODEL
    if not isinstance(flow,dict) or set(flow)!=set(m['numeric']+m['categorical']):
        raise ValueError('Exact 11-feature network schema required')
    if all(flow[k] is None for k in m['numeric']): raise ValueError('No numeric observations')
    terms={}; missing=[]; unknown=[]
    for i,k in enumerate(m['numeric']):
        v=flow[k]
        if v is None: v=m['median'][i]; missing.append(k)
        elif isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v) or v<0: raise ValueError('Invalid '+k)
        terms[k]=(v-m['mean'][i])/m['scale'][i]*m['weights'][i]
    offset=len(m['numeric'])
    for k,levels in zip(m['categorical'],m['categories']):
        v=flow[k]
        if not isinstance(v,str) or not v or len(v)>100: raise ValueError('Invalid '+k)
        terms[k]=m['weights'][offset+levels.index(v)] if v in levels else 0
        if v not in levels: unknown.append(k)
        offset+=len(levels)
    z=m['intercept']+sum(terms.values())
    if not math.isfinite(z): raise ValueError('Feature magnitude outside supported range')
    score=100*(1/(1+math.exp(-z)) if z>=0 else math.exp(z)/(1+math.exp(z)))
    if workflow_source not in (None,'measured','simulated'): raise ValueError('Invalid workflow source')
    if workflow is not None and workflow_source is None: raise ValueError('Workflow provenance required')
    if workflow is not None and not isinstance(workflow,dict): raise ValueError('Invalid workflow')
    human=hfs(workflow or {},expected_time)
    return dict(model=m['model'],technical_ml_score=score,ml_prediction='attack' if score>=50 else 'benign',score_type='uncalibrated model score',hfs=human,hfs_source=workflow_source if human is not None else 'not_available',combined_experimental_risk=combined(score,human),unknown_categories=unknown,missing_numeric=missing,logit_intercept=m['intercept'],logit_contributions=terms,experimental=True)
