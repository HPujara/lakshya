"""Daily-NAV drawdown research. Use python research/train_funds.py after fund_panel.py."""
import argparse
import json
from hashlib import sha256
from pathlib import Path
import os
from datetime import datetime, timezone

for var in ('OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','OMP_NUM_THREADS'):
    os.environ[var]='2'
import numpy as np
import pandas as pd
import lightgbm as lgb
from catboost import CatBoostRegressor
from scipy.optimize import minimize
from sklearn.linear_model import Ridge
from sklearn.neighbors import KNeighborsRegressor
from sklearn.preprocessing import StandardScaler
import torch
from torch import nn
if __package__:
    from .fund_panel import FEATURES, SEQ, STORE, ROOT, END, WIND, load
else:
    from fund_panel import FEATURES, SEQ, STORE, ROOT, END, WIND, load

ALPHA=.9
SEED=173
FOLDS=[('2015-01','2017-12'),('2018-01','2020-12'),('2021-01','2022-12'),('2023-01','2025-11')]
SHOCKS={'credit':['2018-09','2018-12'],'covid':['2020-02','2020-04'],'rates':['2022-01','2022-06']}
CONFIG=dict(objective='quantile',alpha=ALPHA,n_estimators=150,learning_rate=.045,num_leaves=16,
            min_child_samples=90,reg_lambda=2,random_state=SEED,n_jobs=2,verbosity=-1,deterministic=True,force_col_wise=True)


def pinball(y,q):
    err=np.asarray(y)-np.asarray(q)
    return np.maximum(ALPHA*err,(ALPHA-1)*err)


def metrics(y,q):
    y,q=np.asarray(y),np.asarray(q)
    breach=y>q
    return dict(n=len(y),coverage=float((~breach).mean()),pinball=float(pinball(y,q).mean()),
                excess=float((y-q)[breach].mean()) if breach.any() else 0,meanForecast=float(q.mean()))


def split(df,start,end):
    train=df[(df.until<start+'-01')&(~df.held)&df.target.notna()]
    test=df[(df.day.str.slice(0,7).between(start,end))&df.target.notna()]
    if train.empty or test.empty or train.until.max()>=test.day.min():
        raise ValueError('Check embargo and data range')
    return train,test


def linear_quantile(x,y,z):
    # Smoothed pinball with a small L2 coefficient penalty.
    def objective(p):
        r=y-x@p[1:]-p[0]
        a=np.sqrt(r*r+1e-8)
        g=(.5-ALPHA-.5*r/a)/len(r)
        return float(np.mean(.5*a+(ALPHA-.5)*r)+.0001*p[1:]@p[1:]),np.r_[g.sum(),x.T@g+.0002*p[1:]]
    result=minimize(objective,np.r_[np.quantile(y,ALPHA),np.zeros(x.shape[1])],jac=True,method='L-BFGS-B')
    if not result.success:
        raise RuntimeError(result.message)
    return result.x[0]+z@result.x[1:]


def temporal(train,test,x,z,y):
    # Twelve non-overlapping 21-session returns. No temporal padding from future periods.
    torch.manual_seed(SEED)
    torch.set_num_threads(2)
    class TinyCNN(nn.Module):
        def __init__(self):
            super().__init__()
            self.filters=nn.Sequential(nn.Conv1d(1,8,3),nn.ReLU(),nn.Conv1d(8,8,3),nn.ReLU(),nn.AdaptiveAvgPool1d(1))
            self.head=nn.Sequential(nn.Linear(8+x.shape[1],16),nn.ReLU(),nn.Linear(16,1),nn.Sigmoid())
        def forward(self,r,context):
            return self.head(torch.cat([self.filters(r).squeeze(-1),context],dim=1)).flatten()
    net=TinyCNN()
    def tensor(a):
        return torch.as_tensor(np.array(a,copy=True),dtype=torch.float32)
    def returns(frame):
        return tensor(frame[SEQ].values[:,None,:]*10)
    r,ctx,target=returns(train),tensor(x),tensor(y)
    opt=torch.optim.AdamW(net.parameters(),lr=.005)
    for _ in range(14):
        for ix in torch.randperm(len(y)).split(512):
            delta=target[ix]-net(r[ix],ctx[ix])
            loss=torch.maximum(ALPHA*delta,(ALPHA-1)*delta).mean()
            opt.zero_grad()
            loss.backward()
            opt.step()
    with torch.no_grad():
        return net(returns(test),tensor(z)).numpy()


def predict(train,test):
    y=train.target.to_numpy()
    scaler=StandardScaler().fit(train[FEATURES])
    x,z=scaler.transform(train[FEATURES]),scaler.transform(test[FEATURES])
    med=train.groupby('category').target.quantile(ALPHA)
    group=test.category.map(med).fillna(np.quantile(y,ALPHA)).to_numpy()
    own=train.groupby('code').target.quantile(ALPHA)
    history=test.code.map(own).to_numpy()
    # Ridge residuals are calibrated exclusively on a held-back part of each training prefix.
    cutoff=(pd.Timestamp(train.day.max())-pd.DateOffset(months=18)).strftime('%Y-%m')
    fit=(train.until<cutoff).values
    cal=(train.day>=cutoff).values
    scale=StandardScaler().fit(train.loc[fit,FEATURES])
    ridge=Ridge(alpha=20).fit(scale.transform(train.loc[fit,FEATURES]),y[fit])
    bias=np.quantile(y[cal]-ridge.predict(scale.transform(train.loc[cal,FEATURES])),ALPHA)
    near=KNeighborsRegressor(n_neighbors=20,n_jobs=2).fit(x,y).kneighbors(z,return_distance=False)
    model=lgb.LGBMRegressor(**CONFIG).fit(train[FEATURES],y)
    no_group=lgb.LGBMRegressor(**CONFIG).fit(train[FEATURES[:-2]],y)
    cat=CatBoostRegressor(depth=5,iterations=120,learning_rate=.06,loss_function='Quantile:alpha=0.9',
        random_seed=SEED,thread_count=2,verbose=False,allow_writing_files=False).fit(x,y)
    forecasts={'Category history':group,'Fund history':np.where(np.isnan(history),group,history),
               'Trailing drawdown':test.worst252.to_numpy(),'Ridge + residuals':ridge.predict(scale.transform(test[FEATURES]))+bias,
               '20 neighbours':np.quantile(y[near],ALPHA,axis=1),'Linear quantile':linear_quantile(x,y,z),
               'LightGBM':model.predict(test[FEATURES]),'Without category':no_group.predict(test[FEATURES[:-2]]),
               'CatBoost':cat.predict(z),'Temporal CNN':temporal(train,test,x,z,y)}
    return {k:np.clip(v,0,1) for k,v in forecasts.items()}


def interval(test,model,base):
    # Resample whole calendar blocks, retaining all funds sharing a market month.
    loss=pinball(test.target,test[model])-pinball(test.target,test[base])
    block=pd.DataFrame({'diff':loss,'month':test.day.str[:7]}).groupby('month')['diff'].agg(['sum','size']).values
    rng=np.random.default_rng(SEED)
    n=len(block)
    start=rng.integers(n,size=(1000,(n+11)//12,1))
    ix=((start+np.arange(12))%n).reshape(1000,-1)[:,:n]
    sample=block[ix].sum(axis=1)
    return np.quantile(sample[:,0]/sample[:,1],[.025,.975]).tolist()


def summarize(test,names):
    return {key:metrics(test.target,test[key]) for key in names}


def scenario():
    # One simulated year. The reference bootstrap samples a whole historical calendar year.
    raw=pd.read_csv(ROOT/'data/local/monthly.csv')
    r=raw.total_return_pct.values.reshape(-1,12)/100
    rng=np.random.default_rng(SEED)
    def summary(x):
        wealth=np.cumprod(1+np.c_[np.zeros(len(x)),x],axis=1)
        return np.c_[wealth[:,-1]-1,(1-wealth/np.maximum.accumulate(wealth,axis=1)).max(axis=1)]
    def crps(samples,actual):
        n=len(samples)
        spread=np.sum(np.sort(samples,axis=0)*(2*np.arange(n)+1-n)[:,None],axis=0)/n**2
        return np.mean(abs(samples-actual),axis=0)-spread
    trials=[]
    for i in range(12,len(r)):
        a=r[:i].ravel()
        # Two-state switching empirical returns. States use an expanding training prefix only.
        state=(abs(a)>np.quantile(abs(a),.7)).astype(int)
        trans=np.ones((2,2))
        np.add.at(trans,(state[:-1],state[1:]),1)
        prob=trans[:,1]/trans.sum(axis=1)
        paths=np.empty((4000,12))
        s=np.full(4000,state[-1])
        for m in range(12):
            s=(rng.random(4000)<prob[s]).astype(int)
            paths[:,m]=np.where(s,rng.choice(a[state==1],4000),rng.choice(a[state==0],4000))
        actual=summary(r[i:i+1])[0]
        bootstrap=r[rng.integers(0,i,4000)]
        trials.append(dict(year=2006+i,bootstrap=crps(summary(bootstrap),actual).tolist(),
                           switching=crps(summary(paths),actual).tolist()))
    return dict(trials=trials,**{k:np.mean([x[k] for x in trials],axis=0).tolist() for k in ['bootstrap','switching']},
                active='block bootstrap')

def fit_current(all_rows,catalog,dest):
    train=all_rows[all_rows.target.notna()&(all_rows.until<=END)]
    model=lgb.LGBMRegressor(**CONFIG).fit(train[FEATURES],train.target)
    model.booster_.save_model(str(dest/'drawdown.txt'))
    latest=all_rows[all_rows.day.str.startswith('2026-11')].copy()
    names=catalog.set_index('code').name.to_dict()
    factors=model.booster_.predict(latest[FEATURES],pred_contrib=True)
    forecast=model.predict(latest[FEATURES])
    if not np.allclose(factors.sum(axis=1),forecast,atol=1e-8):
        raise ValueError('SHAP sum mismatch')
    rows=[]
    for (_,row),q,contrib in zip(latest.iterrows(),forecast,factors):
        rows.append(dict(code=row.code,name=names[row.code],group=row.category,day=row.day,
                         q=float(np.clip(q,0,1)),base=float(contrib[-1]),raw=float(q),
                         factors=dict(zip(FEATURES,contrib[:-1].tolist()))))
    return sorted(rows,key=lambda x:x['name'])


def publish_run(dest,summary,params):
    # MLflow is opt-in. A failed synchronisation leaves the immutable local record intact.
    import mlflow
    mlflow.set_tracking_uri('sqlite:///'+(STORE/'mlflow.sqlite').as_posix())
    mlflow.set_experiment('Lakshya daily NAV')
    with mlflow.start_run(run_name=dest.name):
        mlflow.log_params({key:str(v) for key,v in params.items()})
        for split_name in ['all','final','unseen']:
            for model,values in summary[split_name].items():
                mlflow.log_metrics({split_name+'/'+model.replace('+','plus')+'/'+k:v for k,v in values.items()})
        for name in ['results.json','drawdown.txt','run.json']:
            mlflow.log_artifact(str(dest/name))


def main(sync=False):
    path,catalog,data=load()
    if len(catalog)!=565 or not set(WIND).issubset(set(catalog.code)):
        raise ValueError('Incomplete pinned cohort')
    held={x for x in catalog.amc.unique() if int(sha256(x.encode()).hexdigest(),16)%6==0}
    data['held']=data.code.isin(catalog[catalog.amc.isin(held)].code)
    folds=[]
    stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    dest=STORE/'runs'/stamp
    dest.mkdir(parents=True)
    params={**CONFIG,'dataset':path.name,'seed':SEED,'features':FEATURES,'folds':FOLDS,
            'held_amcs':sorted(held),'code':sha256(Path(__file__).read_bytes()).hexdigest(),
            'panel':sha256(Path(__file__).with_name('fund_panel.py').read_bytes()).hexdigest(),
            'versions':{k.__name__:str(k.__version__) for k in [lgb,torch,np,pd]}}
    (dest/'run.json').write_text(json.dumps(params,indent=2))
    for start,end in FOLDS:
        train,test=split(data,start,end)
        print('Fold',start,end,train.until.max(),len(train),len(test),flush=True)
        forecast=predict(train,test)
        part=test[['code','category','day','until','target','held']].copy()
        part['fold']=start
        for label,predictions in forecast.items():
            part[label]=predictions
        part.to_csv(dest/(start+'.csv'),index=False)
        folds.append(part)
    out=pd.concat(folds,ignore_index=True)
    names=list(forecast)
    final=folds[-1]
    results=dict(run=stamp,dataset=path.name,schemes=len(catalog),daily=int(catalog.raw.sum()),
                 observations=int(catalog.used.sum()),labels=int(catalog.labels.sum()),
                 incomplete=int(catalog.origins.sum()-catalog.labels.sum()),
                 status=catalog.status.value_counts().to_dict(),groups=catalog.category.value_counts().to_dict(),
                 all=summarize(out,names),final=summarize(final,names),unseen=summarize(out[out.held],names),
                 byFold={p.fold.iloc[0]:summarize(p,names) for p in folds},
                 categories={k:summarize(v,names) for k,v in out.groupby('category')},
                 shocks={k:summarize(out[(out.day.str[:7]<a)&(out.until.str[:7]>=b)],names) for k,(a,b) in SHOCKS.items()},
                 interval=interval(final,'LightGBM','Category history'),scenario=scenario())
    funds=fit_current(data,catalog,dest)
    results['current']=len(funds)
    results['heldAMCs']=len(held)
    (dest/'results.json').write_text(json.dumps(results,indent=2,allow_nan=False))
    bundle=json.dumps(dict(results=results,funds=funds),ensure_ascii=True,allow_nan=False,separators=(',',':')).replace('<','\\u003c')
    (dest/'bundle.json').write_text(bundle)
    (ROOT/'data/funds.js').write_text('globalThis.LAKSHYA_FUNDS='+bundle+';\n',encoding='utf8')
    (STORE/'last-run.txt').write_text(stamp)
    for k,m in results['final'].items():
        print(k,round(m['coverage'],4),round(m['pinball'],6))
    if sync:
        publish_run(dest,results,params)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--mlflow',action='store_true')
    parser.add_argument('--sync-last',action='store_true')
    args=parser.parse_args()
    if args.sync_last:
        dest=STORE/'runs'/(STORE/'last-run.txt').read_text()
        publish_run(dest,json.loads((dest/'results.json').read_bytes()),json.loads((dest/'run.json').read_bytes()))
    else:
        main(args.mlflow)
