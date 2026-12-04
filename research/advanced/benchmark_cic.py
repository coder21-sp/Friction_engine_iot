"""CICIoT2023 official-derivative separate train/test shards, extraction-shortcut sensitivity."""
from pathlib import Path
import json,hashlib
import joblib,numpy as np,pandas as pd
from sklearn.pipeline import make_pipeline
from sklearn.impute import SimpleImputer
from sklearn.ensemble import RandomForestClassifier,HistGradientBoostingClassifier
from sklearn.metrics import confusion_matrix,accuracy_score,balanced_accuracy_score,f1_score,precision_score,recall_score,roc_auc_score,average_precision_score
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.dummy import DummyClassifier
from benchmark_network import digest,stats
R=Path(__file__).parent;D=R/'data';O=R/'output';O.mkdir(exist_ok=True)
LABELS=['Label','Label_orig','attack_class','label']; SEED=42
def load(s):
 d=pd.read_csv(D/f'cic_{s}.csv'); assert d.label.isin([0,1]).all() and (d.label.eq(0)==d.attack_class.eq('Benign')).all()
 x=d.drop(columns=LABELS).apply(pd.to_numeric,errors='raise').replace([np.inf,-np.inf],np.nan)
 return x,d.label,d.attack_class
def calc(m,x,y,f):
 p=m.predict(x);s=m.predict_proba(x)[:,1];tn,fp,fn,tp=map(int,confusion_matrix(y,p,labels=[0,1]).ravel())
 return dict(n=len(y),tn=tn,fp=fp,fn=fn,tp=tp,accuracy=accuracy_score(y,p),balanced_accuracy=balanced_accuracy_score(y,p),f1=f1_score(y,p,zero_division=0),precision=precision_score(y,p,zero_division=0),recall=recall_score(y,p,zero_division=0),fpr=fp/(tn+fp),fnr=fn/(fn+tp),auc=roc_auc_score(y,s),ap=average_precision_score(y,s),families={str(k):{'n':int(len(v)),'correct':int(v.correct.sum())} for k,v in pd.DataFrame({'family':f,'correct':p==y}).groupby('family')})
def main():
 x,y,f=load('train');xt,yt,ft=load('test'); assert x.shape[1]==46 and list(x)==list(xt)
 configs={'all_46':list(x),'reduced_sensitivity':[k for k in x if k not in {'Number','Weight','IAT','Tot sum','Tot size','Magnitue','Radius','Covariance','Variance','Std'}]}
 report={'sources':{s:digest(D/f'cic_{s}.csv') for s in ['train','test']},'raw_train':len(x),'raw_test':len(xt),'train_labels':{str(k):int(v) for k,v in y.value_counts().items()},'test_labels':{str(k):int(v) for k,v in yt.value_counts().items()},'runs':{},'limitation':'Separate shuffled derivative shards; original capture identifiers absent. Reduced features are a sensitivity check, not proof of no leakage.'}
 for config,cols in configs.items():
  a=x[cols];b=xt[cols];h=pd.util.hash_pandas_object(a,index=False);ht=pd.util.hash_pandas_object(b,index=False)
  keep=~y.groupby(h).transform('nunique').gt(1)&~h.duplicated();tr=a[keep];ty=y[keep]
  if len(tr)>75000:
   idx=ty.groupby(ty,group_keys=False).sample(frac=75000/len(tr),random_state=SEED).index;tr=tr.loc[idx];ty=ty.loc[idx]
  # Remove overlap against entire source train shard, not only fit sample.
  novel=~ht.isin(set(h)); assert yt[novel].nunique()==2
  report['runs'][config]={'features':cols,'fit_count':len(tr),'novel_count':int(novel.sum()),'overlap_count':int((~novel).sum()),'models':{}}
  models={'majority':make_pipeline(SimpleImputer(strategy='median'),DummyClassifier(strategy='most_frequent')),
   'logistic':make_pipeline(SimpleImputer(strategy='median'),StandardScaler(),LogisticRegression(class_weight='balanced',max_iter=1000,random_state=SEED)),
   'random_forest':make_pipeline(SimpleImputer(strategy='median'),RandomForestClassifier(n_estimators=70,max_depth=15,min_samples_leaf=3,class_weight='balanced_subsample',n_jobs=3,random_state=SEED)),
   'gradient_boosting':make_pipeline(SimpleImputer(strategy='median'),HistGradientBoostingClassifier(max_iter=80,class_weight='balanced',random_state=SEED))}
  for name,m in models.items():
   m.fit(tr,ty); result={'all':calc(m,b,yt,ft),'novel_features_only':calc(m,b[novel],yt[novel],ft[novel])}; report['runs'][config]['models'][name]=result
   print(config,name,round(result['novel_features_only']['balanced_accuracy'],4),round(result['novel_features_only']['fpr'],4),flush=True)
   if name=='random_forest':
    path=O/f'cic_{config}_{name}.joblib';joblib.dump(m,path,compress=3);np.testing.assert_allclose(joblib.load(path).predict_proba(b.head()),m.predict_proba(b.head()))
 (O/'cic_results.json').write_text(json.dumps(report,indent=2))
if __name__=='__main__':main()
