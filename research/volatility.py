"""Expanding one-month-ahead volatility benchmark. No third-party runtime."""
import csv
import math
import statistics
import random
from pathlib import Path

MODELS=['Last month','Trailing 12 months','Ridge regression','EWMA']
DECAY=2**(-1/3)


def features(history):
    # Nested average log volatility over 1, 3, and 12 months.
    return [statistics.mean(math.log(x) for x in history[-n:]) for n in (1,3,12)]


def ridge(x,y,query):
    # Solve a 3-feature centred ridge regression with fixed penalty 1.
    center=list(map(statistics.mean,zip(*x)))
    offset=statistics.mean(y)
    z=[[v-m for v,m in zip(row,center)] for row in x]
    rows=[]
    for i in range(3):
        lhs=[sum(row[i]*row[j] for row in z)+int(i==j) for j in range(3)]
        rhs=sum(row[i]*(target-offset) for row,target in zip(z,y))
        rows.append(lhs+[rhs])
    for i in range(3):
        divisor=rows[i][i]
        rows[i]=[v/divisor for v in rows[i]]
        for j in range(3):
            if i==j:
                continue
            mult=rows[j][i]
            rows[j]=[a-mult*b for a,b in zip(rows[j],rows[i])]
    return offset+sum(row[-1]*(q-m) for row,q,m in zip(rows,query,center))


def evaluate(records):
    history=[]
    x,y=[],[]
    predictions=[]
    variance=None
    for record in records:
        month=record['month']
        if month>='2023-01':
            break
        if not math.isfinite(record['vol']) or record['vol']<=0:
            raise ValueError('Volatility must be positive and finite')
        if len(history)>=12:
            query=features(history)
            if month>='2011-01':
                if len(y)<48:
                    raise ValueError('Insufficient training labels')
                estimates=[history[-1],statistics.mean(history[-12:]),math.exp(ridge(x,y,query)),math.sqrt(variance)]
                predictions.append(dict(month=month,through=records[len(history)-1]['month'],
                                        **dict(zip(MODELS,estimates)),actual=record['vol']))
            x.append(query)
            y.append(math.log(record['vol']))
        history.append(record['vol'])
        variance=record['vol']**2 if variance is None else DECAY*variance+(1-DECAY)*record['vol']**2
    return predictions


def resample(deltas,block,draws=2000,seed=730029):
    """Central 95% of mean differences under circular paired-error resampling."""
    n=len(deltas)
    if not 0<block<=n or draws<2 or not all(math.isfinite(x) for x in deltas):
        raise ValueError('Invalid resampling inputs')
    rng=random.Random(seed)
    complete,tail=divmod(n,block)
    wrapped=deltas+deltas
    sums=[math.fsum(wrapped[i:i+block]) for i in range(n)]
    estimates=[]
    for _ in range(draws):
        total=math.fsum(sums[rng.randrange(n)] for _ in range(complete))
        if tail:
            first=rng.randrange(n)
            total+=math.fsum(wrapped[first:first+tail])
        estimates.append(total/n)
    q=statistics.quantiles(estimates,n=40,method='inclusive')
    return [q[0],q[-1]]


def diagnostics(predictions):
    months=[f'{year}-{month:02d}' for year in range(2011,2023) for month in range(1,13)]
    if [r['month'] for r in predictions]!=months or [r['through'] for r in predictions]!=['2010-12']+months[:-1]:
        raise ValueError('Missing or misaligned forecast month')
    baseline=MODELS[0]
    def errors(model):
        return [abs(row[model]-row['actual']) for row in predictions]
    previous=errors(baseline)
    summary=[]
    for model in MODELS:
        losses=errors(model)
        delta=[x-y for x,y in zip(losses,previous)]
        if not all(math.isfinite(x) for x in losses):
            raise ValueError('Invalid prediction or target')
        summary.append(dict(model=model,n=len(predictions),mae=statistics.mean(losses),
                            rmse=math.sqrt(statistics.mean(x*x for x in losses)),
                            wins=sum(x<0 for x in delta),ties=delta.count(0),
                            yearly=[statistics.mean(losses[i:i+12]) for i in range(0,len(losses),12)],
                            gap=statistics.mean(delta),six=resample(delta,6),twelve=resample(delta,12)))
    return summary


def report(records):
    predictions=evaluate(records)
    summary=diagnostics(predictions)
    path=Path(__file__).resolve().parents[1]/'data/local/volatility.csv'
    with path.open('w',encoding='utf8',newline='') as out:
        w=csv.DictWriter(out,fieldnames=predictions[0].keys())
        w.writeheader()
        w.writerows(predictions)
    return summary,predictions