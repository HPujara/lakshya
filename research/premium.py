"""Isolated 2026 premium test. The source panel used by planners ends in 2025."""
from datetime import date
from collections import defaultdict
from statistics import fmean
import math
import random
import os

if __package__:
    from . import refresh, monthly, references as ref
else:
    import refresh, monthly, references as ref


def paired(prices, navs, code):
    groups = defaultdict(list)
    for (day, _), row in prices.items():
        if '2026-01' <= day[:7] <= '2026-11':
            if row['series'] != 'EQ':
                raise ValueError('Unexpected trading series')
            groups[day[:7]].append((day, row['close']))
    result = []
    for i in range(1, 12):
        group = sorted(groups[f'2026-{i:02}'])
        if len(group) < 15 or any((date.fromisoformat(b[0])-date.fromisoformat(a[0])).days > 8
                                  for a,b in zip(group, group[1:])):
            raise ValueError('Incomplete month of closes')
        day, price = group[-1]
        nav = navs.get((day,code),{}).get('nav')
        if not nav or not math.isfinite(nav) or nav <= 0 or not math.isfinite(price) or price <= 0:
            raise ValueError('Check matched close and NAV on '+day)
        bp = 10000 * (price / nav - 1)
        if abs(bp) > 1000:
            raise ValueError('Check premium and unit basis on '+day)
        result.append(dict(day=day,price=price,nav=nav,bp=bp))
    return result


def ridge(x, y):
    mean = fmean(y)
    columns = list(zip(*x))
    centers = [fmean(c) for c in columns]
    scales = [math.sqrt(fmean((v-m)**2 for v in c)) or 1 for c,m in zip(columns,centers)]
    def normalize(row):
        return [(v-m)/s for v,m,s in zip(row,centers,scales,strict=True)]
    cols = list(zip(*(normalize(row) for row in x)))
    def dot(a,b):
        return math.fsum(u*v for u,v in zip(a,b,strict=True))
    matrix = [[dot(c,d)+(i==j) for j,d in enumerate(cols)]+[dot(c,[v-mean for v in y])]
              for i,c in enumerate(cols)]
    for k in range(len(cols)):
        denom = matrix[k][k]
        matrix[k] = [v/denom for v in matrix[k]]
        for i,row in enumerate(matrix):
            if i != k:
                matrix[i] = [v-row[k]*m for v,m in zip(row,matrix[k])]
    weights = [r[-1] for r in matrix]
    return lambda row: mean + dot(normalize(row), weights)


def predictors(history, libraries=()):
    if len(history)<12 or not all(map(math.isfinite,history)):
        raise ValueError('Insufficient clean premium history')
    x = [history[i-3:i] for i in range(3,len(history))]
    y = history[3:]
    models = {'Zero':lambda row: 0, 'Last':lambda row: row[-1], 'Mean':fmean, 'Ridge':ridge(x,y)}
    for name in libraries:
        options = dict(n_estimators=40,max_depth=2,learning_rate=.05,random_state=117,n_jobs=1)
        if name=='XGBoost':
            from xgboost import XGBRegressor
            reg = XGBRegressor(**options)
        elif name=='LightGBM':
            from lightgbm import LGBMRegressor
            reg = LGBMRegressor(**options,verbosity=-1)
        elif name=='CatBoost':
            from catboost import CatBoostRegressor
            reg = CatBoostRegressor(iterations=40,depth=2,learning_rate=.05,random_seed=117,
                                    thread_count=1,verbose=False,allow_writing_files=False)
        else:
            raise ValueError('Unsupported model')
        reg.fit(x,y)
        models[name] = lambda row,m=reg: float(m.predict([row])[0])
    return models


def forecast(history, observations, libraries=()):
    models = predictors(history,libraries)
    lag = history[-3:]
    rows = []
    for record in observations:
        pred = {k:f(lag) for k,f in models.items()}
        if not all(map(math.isfinite,pred.values())):
            raise ValueError('Nonfinite prediction')
        rows.append(dict(**record,pred=pred))
        lag = lag[1:]+[record['bp']]
    return rows


def interval(d):
    rng = random.Random(117)
    estimates = []
    n = len(d)
    for _ in range(2000):
        sample = []
        while len(sample)<n:
            start = rng.randrange(n)
            sample.extend(d[(start+i)%n] for i in range(3))
        estimates.append(fmean(sample[:n]))
    estimates.sort()
    return [estimates[99],estimates[1899]]


def build(funds):
    extra = tuple(filter(None,os.getenv('LAKSHYA_BOOSTERS','').split(',')))
    panel = {}
    for name,(code,_,_,_) in ref.FUNDS.items():
        _,prices = refresh.checked(monthly.LOCAL,name.lower()+'.csv')
        _,navs = refresh.checked(monthly.LOCAL,'nav-'+code+'.json')
        series = funds[name]['observations']
        if series[-1]['date']!='2025-12-31':
            raise ValueError('Training must end in December 2025')
        panel[name] = forecast([100*r['premium'] for r in series],paired(prices,navs,code),extra)
    by_month = list(zip(*panel.values(),strict=True))
    if any(len({r['day'] for r in rows})!=1 for rows in by_month):
        raise ValueError('Fund closes differ')
    scores = []
    for model in by_month[0][0]['pred']:
        errors = {name:[r['pred'][model]-r['bp'] for r in series] for name,series in panel.items()}
        per = {key:fmean(map(abs,e)) for key,e in errors.items()}
        delta = [fmean(abs(r['pred'][model]-r['bp'])-abs(r['bp']) for r in rows) for rows in by_month]
        scores.append(dict(name=model,mae=fmean(per.values()),bias=fmean(map(fmean,errors.values())),
                           per=per,delta=fmean(delta),band=interval(delta)))
    print('ETF holdout MAE (bp)',[(r['name'],round(r['mae'],3)) for r in scores])
    return dict(panel=panel,scores=scores)
