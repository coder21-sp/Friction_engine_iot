"""Pooled-domain experiment; retain IP-pair and capture holdouts."""
from benchmark_network import *
def main():
    ton=clean(load_ton());iot=clean(load_iot23())
    ttr,tte=split_ton(ton)
    itr=iot[iot.group.isin(['3','20','42'])];ite=iot[iot.group.isin(['21','34','44'])]
    assert not set(ttr.group)&set(tte.group) and not set(itr.group)&set(ite.group)
    sources={'ton':ttr,'iot23':itr}
    fit=pd.concat([v.assign(domain=k) for k,v in sources.items()],ignore_index=True)
    h=hashes(fit);fit=fit.loc[~h.duplicated()&~fit.label.groupby(h).transform('nunique').gt(1)]
    # Equal total sample weight from each domain, then balance labels within each domain.
    w=fit.groupby(['domain','label']).label.transform('size').rdiv(len(fit)/4).to_numpy()
    seen=set(hashes(fit))
    result={'fit':stats(fit),'fit_by_domain':fit.groupby(['domain','label']).size().to_dict().__str__(),'method':'Shared 11 network features; equal total weight per dataset/class; fixed 0.5 threshold; no tuning on test','limitation':'Repeated exploratory holdouts, not independent confirmatory data. No measured HFS.','models':{}}
    for name in ('logistic','random_forest','gradient_boosting'):
        m=models()[name];last=m.steps[-1][0]
        # Explicit weights already balance classes; avoid weighting twice.
        m.set_params(**{last+'__class_weight':None})
        m.fit(fit[FEATURES],fit.label,**{last+'__sample_weight':w})
        out={}
        for name2,d in [('ton',tte),('iot23',ite)]:
            novel=d.loc[~hashes(d).isin(seen)]
            out[name2]={'all':evaluate(m,d),'novel_features_only':evaluate(m,novel)}
        result['models'][name]=out
        print(name,[(k,round(v['all']['balanced_accuracy'],4),round(v['all']['fpr'],4),round(v['all']['recall'],4)) for k,v in out.items()],flush=True)
        joblib.dump(m,OUT/f'pooled_{name}.joblib',compress=3)
    (OUT/'pooled_study.json').write_text(json.dumps(result,indent=2))
if __name__=='__main__':main()
