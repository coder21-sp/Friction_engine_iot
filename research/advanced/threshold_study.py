"""Exploratory threshold selection on separate TON IP-pair validation groups."""
from benchmark_network import *
from sklearn.metrics import roc_curve
def score(y,s,t):
    p=s>=t;tn,fp,fn,tp=map(int,confusion_matrix(y,p,labels=[0,1]).ravel())
    return dict(tn=tn,fp=fp,fn=fn,tp=tp,fpr=fp/(tn+fp),recall=tp/(tp+fn),balanced_accuracy=balanced_accuracy_score(y,p),f1=f1_score(y,p,zero_division=0))
def main():
    ton=clean(load_ton()); outer,te=split_ton(ton)
    a,b=next(GroupShuffleSplit(n_splits=1,test_size=.25,random_state=71).split(outer,groups=outer.group))
    tr,va=outer.iloc[a],outer.iloc[b]
    assert not set(tr.group)&set(va.group) and not set(va.group)&set(te.group)
    h=hashes(tr);tr=tr.loc[~h.duplicated()&~tr.label.groupby(h).transform('nunique').gt(1)]
    # Remove validation and test feature overlap with fit; test also excludes validation fingerprints.
    va=va.loc[~hashes(va).isin(set(hashes(tr)))]
    novel=te.loc[~hashes(te).isin(set(hashes(tr))|set(hashes(va)))]
    iot=clean(load_iot23());iot=iot[iot.group.isin(['21','34','44'])]
    report={'fit':stats(tr),'validation':stats(va),'test':stats(te),'novel_test':stats(novel),'objective':'max validation recall subject to FPR <= 10%; no test-based threshold tuning','limitation':'Previously examined test captures; exploratory, not fresh independent confirmation. New model fit excludes validation groups.','models':{}}
    for name in ('logistic','random_forest','gradient_boosting'):
        m=models()[name];m.fit(tr[FEATURES],tr.label)
        s=m.predict_proba(va[FEATURES])[:,1];fpr,tpr,ts=roc_curve(va.label,s,drop_intermediate=False)
        valid=np.flatnonzero((fpr<=.1)&np.isfinite(ts));idx=max(valid,key=lambda j:(tpr[j],-fpr[j],ts[j])) if len(valid) else None
        threshold=float(ts[idx]) if idx is not None else 1.000001
        result={'threshold':threshold,'validation':score(va.label,s,threshold),'test':{}}
        for k,d in [('ton_holdout',te),('ton_novel',novel),('iot23_external',iot)]:
            p=m.predict_proba(d[FEATURES])[:,1];result['test'][k]={'default':score(d.label,p,.5),'selected':score(d.label,p,threshold)}
        report['models'][name]=result
        print(name,threshold,result['test'],flush=True)
    (OUT/'threshold_study.json').write_text(json.dumps(report,indent=2))
if __name__=='__main__':main()
