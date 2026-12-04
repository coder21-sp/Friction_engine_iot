"""Reproducible offline network-only benchmark, including cross-dataset evaluation."""
from pathlib import Path
import hashlib,json,platform
import joblib,numpy as np,pandas as pd,sklearn
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import make_pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import OneHotEncoder,StandardScaler
from sklearn.ensemble import RandomForestClassifier,HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.dummy import DummyClassifier
from sklearn.metrics import confusion_matrix,accuracy_score,balanced_accuracy_score,precision_score,recall_score,f1_score,average_precision_score,roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
R=Path(__file__).resolve().parent; D=R/'data'; OUT=R/'output';OUT.mkdir(exist_ok=True)
SEED=42
NUM=['duration','src_bytes','dst_bytes','missed_bytes','src_pkts','src_ip_bytes','dst_pkts','dst_ip_bytes']
CAT=['proto','service','conn_state']; FEATURES=NUM+CAT
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def load_ton():
    p=D/'ton.csv'; assert digest(p)=='26ddc513552de36de6428b2e578efaed2b57504c716dfba847cc0109a64e1974'
    d=pd.read_csv(p,low_memory=False)
    assert d.label.isin([0,1]).all() and (d.label.eq(0)==d.type.eq('normal')).all()
    # Undirected IP pair grouping, not model input; source timestamps/capture IDs absent.
    d['group']=['|'.join(sorted((str(a),str(b)))) for a,b in zip(d.src_ip,d.dst_ip)]
    d=d.rename(columns={'type':'family'});return d[FEATURES+['group','label','family']]
def load_iot23():
    rows=[]
    for p in sorted((D/'iot23').glob('*.log')):
        for line in p.open():
            if line.startswith('#'):continue
            a=line.rstrip('\n').split('\t')
            if len(a)==21:
                a=a[:20]+a[-1].split()
            if len(a)!=23 or a[21] not in ('Benign','Malicious'): raise ValueError(f'Unsupported record {p.name}')
            rows.append(dict(zip(FEATURES,[a[i] for i in [8,9,10,14,16,17,18,19,6,7,11]]),group=p.stem,label=int(a[21]=='Malicious'),family='Benign' if a[21]=='Benign' else a[22]))
    return pd.DataFrame(rows)
def clean(d):
    d=d.copy()
    for k in NUM:d[k]=pd.to_numeric(d[k],errors='coerce').replace([np.inf,-np.inf],np.nan)
    for k in CAT:d[k]=d[k].fillna('-').astype(str)
    return d
def hashes(d):return pd.util.hash_pandas_object(d[FEATURES],index=False)
def preprocess(dense=False):
    return ColumnTransformer([('num',make_pipeline(SimpleImputer(strategy='median'),StandardScaler()),NUM),('cat',OneHotEncoder(handle_unknown='ignore',sparse_output=not dense),CAT)],sparse_threshold=0 if dense else .9)
def models():
    return {'majority':make_pipeline(preprocess(),DummyClassifier(strategy='most_frequent')),
            'logistic':make_pipeline(preprocess(),LogisticRegression(class_weight='balanced',max_iter=500,random_state=SEED)),
            'random_forest':make_pipeline(preprocess(),RandomForestClassifier(n_estimators=70,max_depth=15,min_samples_leaf=3,class_weight='balanced_subsample',random_state=SEED,n_jobs=3)),
            'gradient_boosting':make_pipeline(preprocess(True),HistGradientBoostingClassifier(max_iter=80,class_weight='balanced',random_state=SEED))}
def evaluate(model,d):
    y=d.label; p=model.predict(d[FEATURES]); s=model.predict_proba(d[FEATURES])[:,1]
    tn,fp,fn,tp=map(int,confusion_matrix(y,p,labels=[0,1]).ravel())
    assert tn+fp+fn+tp==len(d)
    families={str(k):{'n':int(len(v)),'correct':int((v.pred==v.label).sum())} for k,v in d.assign(pred=p).groupby('family')}
    return dict(n=len(d),tn=tn,fp=fp,fn=fn,tp=tp,accuracy=accuracy_score(y,p),balanced_accuracy=balanced_accuracy_score(y,p),precision=precision_score(y,p,zero_division=0),recall=recall_score(y,p,zero_division=0),f1=f1_score(y,p,zero_division=0),fpr=fp/(tn+fp),fnr=fn/(fn+tp),ap=average_precision_score(y,s),auc=roc_auc_score(y,s),families=families)
def split_ton(d):
    tr,te=next(GroupShuffleSplit(n_splits=1,test_size=.25,random_state=SEED).split(d,groups=d.group))
    return d.iloc[tr],d.iloc[te]
def stats(d):return {'n':len(d),'labels':{str(k):int(v) for k,v in d.label.value_counts().items()},'groups':int(d.group.nunique())}
def main():
    ton=clean(load_ton()); iot=clean(load_iot23())
    ton_train,ton_test=split_ton(ton)
    iot_train=iot[iot.group.isin(['3','20','42'])];iot_test=iot[iot.group.isin(['34','21','44'])]
    ds={'ton':(ton_train,ton_test),'iot23':(iot_train,iot_test)}
    report={'schema':FEATURES,'seed':SEED,'versions':{'python':platform.python_version(),'sklearn':sklearn.__version__},'source_hashes':{p.name:digest(p) for p in [D/'ton.csv',*sorted((D/'iot23').glob('*.log'))]},'datasets':{},'runs':{}}
    for name,(tr,te) in ds.items():
        assert not set(tr.group)&set(te.group)
        assert tr.label.nunique()==2 and te.label.nunique()==2
        report['datasets'][name]={'train':stats(tr),'test':stats(te),'groups_disjoint':True,'test_groups':sorted(te.group.unique()) if name=='iot23' else None}
        # Do not leak exact duplicate feature vectors from train into evaluation; also retain full holdout results.
        h=hashes(tr); conflicts=tr.label.groupby(h).transform('nunique').gt(1); train=tr.loc[~conflicts&~h.duplicated()]
        # Bound training compute by stratified sampling on the training fold only.
        if len(train)>65000:
            train=train.groupby('label',group_keys=False).sample(frac=65000/len(train),random_state=SEED)
        report['datasets'][name]['fit']=stats(train); seen=set(hashes(train))
        for mname,m in models().items():
            m.fit(train[FEATURES],train.label)
            key=f'{name}/{mname}'; rr={}
            for target,(_,test) in ds.items():
                disjoint=test.loc[~hashes(test).isin(seen)]
                rr[target]={'all':evaluate(m,test),'novel_features_only':evaluate(m,disjoint) if disjoint.label.nunique()==2 else None,'overlap_rows':len(test)-len(disjoint)}
            report['runs'][key]=rr
            print(key,[(t,round(v['all']['balanced_accuracy'],4),round(v['all']['fpr'],4)) for t,v in rr.items()],flush=True)
            if mname!='majority':
                p=OUT/f'{name}_{mname}.joblib';joblib.dump(m,p,compress=3); np.testing.assert_allclose(joblib.load(p).predict_proba(te[FEATURES].head(500)),m.predict_proba(te[FEATURES].head(500)))
    (OUT/'network_results.json').write_text(json.dumps(report,indent=2))
if __name__=='__main__':main()
