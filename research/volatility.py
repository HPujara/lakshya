"""Expanding one-month-ahead volatility benchmark. No third-party runtime."""
import csv
import math
import statistics
from pathlib import Path

MODELS=['Last month','Trailing 12 months','Ridge regression']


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
    for record in records:
        month=record['month']
        if month>='2023-01':
            break
        if len(history)>=12:
            query=features(history)
            if month>='2011-01':
                if len(y)<48:
                    raise ValueError('Insufficient training labels')
                estimates=[history[-1],statistics.mean(history[-12:]),math.exp(ridge(x,y,query))]
                predictions.append(dict(month=month,through=records[len(history)-1]['month'],
                                        **dict(zip(MODELS,estimates)),actual=record['vol']))
            x.append(query)
            y.append(math.log(record['vol']))
        history.append(record['vol'])
    return predictions


def report(records):
    predictions=evaluate(records)
    path=Path(__file__).resolve().parents[1]/'data/local/volatility.csv'
    with path.open('w',encoding='utf8',newline='') as out:
        w=csv.DictWriter(out,fieldnames=predictions[0].keys())
        w.writeheader()
        w.writerows(predictions)
    return [dict(model=m,n=len(predictions),
                 mae=statistics.mean(abs(row[m]-row['actual']) for row in predictions),
                 rmse=math.sqrt(statistics.mean((row[m]-row['actual'])**2 for row in predictions)))
            for m in MODELS]