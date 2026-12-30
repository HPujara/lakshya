"""Run from the Lakshya checkout with optional booster dependencies."""
from pathlib import Path
import sys,os,subprocess,json,math,importlib.metadata as meta,warnings
from statistics import fmean
root=Path(__file__).resolve().parents[1]
dest=root/'data'/'local'
os.chdir(root)
sys.path.insert(0,str(root))
from research import premium
os.environ['LAKSHYA_BOOSTERS']='XGBoost,LightGBM,CatBoost'
versions={name:meta.version(name) for name in ('xgboost','lightgbm','catboost','scikit-learn','numpy','scipy')}
print(versions,flush=True)
def read(bundle):
    s=Path('data/'+bundle+'.js').read_text(encoding='utf8').strip()
    return json.loads(s.split('=',1)[1].strip().rstrip(';'))
data=read('series')
o=read('validation')
assert data['sha256']==o['equityHash'] and data['gilt']['hash']==o['giltHash']
result=premium.build(data['references']['funds'])
assert data['holdout']['scores']==result['scores'][:4]
assert len(result['panel'])==7
assert all(len(v)==11 for v in result['panel'].values())
(dest/'ETF results.json').write_text(json.dumps(dict(versions=versions,**result),allow_nan=False),encoding='utf8')
print('ETF panel checked',flush=True)
panel=json.loads(subprocess.check_output(['node','-e',"const p=require('./research/panel'),d=p.read();process.stdout.write(JSON.stringify(p.features(d.rows,d.releases)))"]))
import xgboost, lightgbm, catboost
opts=dict(n_estimators=40,max_depth=2,learning_rate=.05,random_state=117,n_jobs=1)
rows=o['study']['rows']
assert len(panel)==204 and len(rows)==96
for j in range(8):
    cutoff=108+j*12
    train,test=panel[:cutoff],panel[cutoff:cutoff+12]
    assert train[-1]['month']==str(2017+j)+'-12' and test[0]['month']==str(2018+j)+'-01'
    for a,b in zip(test,rows[j*12:],strict=False):
        assert a['month']==b['month'] and a['actual']==b['actual'] and a['x']==b['x'] and a['through'][:7]<a['month']
    x=[r['x'] for r in train]
    y=[r['y'] for r in train]
    for label,model in [('XGBoost',xgboost.XGBRegressor(**opts)),('LightGBM',lightgbm.LGBMRegressor(**opts,verbosity=-1)),('CatBoost',catboost.CatBoostRegressor(iterations=40,depth=2,learning_rate=.05,random_seed=117,thread_count=1,verbose=False,allow_writing_files=False))]:
        model.fit(x,y)
        yh=model.predict([r['x'] for r in test])
        assert len(yh)==12
        for i,v in enumerate(yh):
            rows[j*12+i]['predictions'][label]=math.exp(v)
def summarize(name):
    errs=[r['predictions'][name]-r['actual'] for r in rows]
    return dict(name=name,mae=fmean(map(abs,errs)),rmse=math.sqrt(fmean(v*v for v in errs)),bias=fmean(errs),yearly=[fmean(map(abs,errs[i:i+12])) for i in range(0,len(errs),12)])
scores=sorted([summarize(m) for m in rows[0]['predictions']],key=lambda t:t['mae'])
assert len(scores)==23
for s in o['study']['scores']:
    assert abs(s['mae']-next(t['mae'] for t in scores if t['name']==s['name']))<1e-9
print([(s['name'],round(s['mae'],4),round(s['rmse'],3)) for s in scores])
(dest/'Monthly results.json').write_text(json.dumps(dict(versions=versions,scores=scores,rows=rows),allow_nan=False),encoding='utf8')
