"""Read two pinned public mirrors as data only. Check against an official annual reference."""
import calendar
import csv
import hashlib
import io
import math
import statistics
import urllib.request
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path

LOCAL=Path(__file__).resolve().parents[1]/'data/local'
ARCHIVES=[
    ('archive1.csv','Harshitha-282007/nifty50-volatility-forecasting','1ad9549e45ad60222371db58465eedfde31b2813',
     'data/raw/nifty50_tri.csv','184d043c2b2421653f75441ec32ce5585cd939dde4848a2b611b0d8290c5b58b'),
    ('archive4.csv','stockpilot-hq/stockpilot-engine','dd514aefa42a1a689ad374c63ae347a75ef77784',
     'data/nifty50_tri.csv','0f9e034e2db4af04c6ac5810372381b3683ab46e5b47b1d180b2a8c12f3ae0ce')
]


def download():
    LOCAL.mkdir(exist_ok=True,parents=True)
    for filename,repo,revision,path,sha in ARCHIVES:
        target=LOCAL/filename
        if target.exists():
            check(target.read_bytes(),sha)
            continue
        url=f'https://raw.githubusercontent.com/{repo}/{revision}/{path}'
        with urllib.request.urlopen(url, timeout=30) as response:
            raw=response.read(1000000)
        check(raw,sha)
        target.write_bytes(raw)


def check(raw,sha):
    if hashlib.sha256(raw).hexdigest()!=sha:
        raise ValueError('Unexpected source hash. Inspect the snapshot before rebuilding.')


def read(raw,kind):
    rows=csv.DictReader(io.StringIO(raw.decode('utf-8-sig')))
    header=['Index Name','Date','TotalReturnsIndex','NTR_Value'] if kind==0 else ['date','tri','ntr']
    if rows.fieldnames!=header:
        raise ValueError('Expected explicitly labelled total-return levels')
    result={}
    prev=None
    for row in rows:
        if kind==0:
            if row['Index Name'].upper()!='NIFTY 50':
                raise ValueError('Unexpected index')
            d=datetime.strptime(row['Date'],'%d %b %Y').date()
            level=float(row['TotalReturnsIndex'])
        else:
            d=date.fromisoformat(row['date'])
            level=float(row['tri'])
        if not math.isfinite(level) or level<=0 or None in row or (prev and d<=prev):
            raise ValueError(f'Invalid or unsorted input at {d}')
        if prev and ((d-prev).days>7 or abs(level/result[prev]-1)>.3):
            raise ValueError(f'Gap or daily move requires review at {d}')
        result[d]=level
        prev=d
    return result


def reconcile(first,second):
    common_stop=min(max(first),max(second))
    a={d:v for d,v in first.items() if d<=common_stop}
    b={d:v for d,v in second.items() if d<=common_stop}
    if a!=b:
        raise ValueError('Daily mirrors disagree on dates or total-return levels.')
    return a


def make_months(levels,annual):
    months=defaultdict(list)
    for d,level in levels.items():
        months[d.year,d.month].append((d,level))
    differences=[]
    for year,value in annual.items():
        r=100*(months[year,12][-1][1]/months[year-1,12][-1][1]-1)
        if abs(r-value)>.05001:
            differences.append(dict(year=year,reference=value,computed=r))
    if [x['year'] for x in differences]!=[2004,2005]:
        raise ValueError('Unexpected annual reconciliation result. Review the reference file.')
    close=months[2005,12][-1][1]
    records=[]
    for year in range(2006,2026):
        for month in range(1,13):
            rows=months[year,month]
            if len(rows)<15 or calendar.monthrange(year,month)[1]-rows[-1][0].day>5:
                raise ValueError(f'Incomplete month {year}-{month}')
            previous=close
            log_returns=[]
            for day,x in rows:
                log_returns.append(math.log(x/close))
                close=x
            records.append(dict(month=f'{year}-{month:02}',date=day.isoformat(),sessions=len(rows),
                                total_return_pct=(close/previous-1)*100,
                                vol=100*math.sqrt(252*statistics.mean(x*x for x in log_returns))))
    return records,differences


def prepare(annual):
    sources=[]
    for i,(filename,_,_,_,sha) in enumerate(ARCHIVES):
        raw=(LOCAL/filename).read_bytes()
        check(raw,sha)
        sources.append(read(raw,i))
    common=reconcile(*sources)
    rows,issues=make_months(common,annual)
    with (LOCAL/'monthly.csv').open('w',encoding='utf8',newline='') as out:
        w=csv.DictWriter(out,fieldnames=rows[0].keys())
        w.writeheader()
        w.writerows(rows)
    print('Matched daily rows',len(common),'| monthly returns',len(rows),'| excluded discrepancies',issues)
    return rows,issues,len(common)


if __name__=='__main__':
    download()