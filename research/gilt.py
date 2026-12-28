"""Build and cross-check a single managed gilt fund's growth NAV series."""
import csv
import hashlib
import io
import json
import math
from datetime import date, datetime
from urllib.request import urlopen

if __package__:
    from .monthly import LOCAL, check
else:
    from monthly import LOCAL, check

PREFIX='https://raw.githubusercontent.com/'
ARCHIVES={
    'gilt.json':('paganwinter/mf-data/740da5495a539206c3b59ff780fa1d1374fe9509/data/navs/101001.json',
                 '5fbbf7a210beab865c62733a93061db0215084ae9abc453dc580c63c49944e26'),
    'gilt-early.csv':('priyanshusibu/Data-Science/60db7558061369d0a9909acace12f7e5bb3f7b3a/API-SCRAPING-DATA/101001.csv',
                      'c9fc5f9e351f11df448684cbc69dfeff6128663dafcc7337c8f925fe7640d562'),
    'gilt-recent.json':('techmuns/AmfiBeas/6ad26a17217a76a60094977b0b00520ad5ca95c9/public/nav-history/2754.json',
                        'faaadca8da6689f68c1974b10a75e92e41e396a6ad2636c86f30da66275ad8e2')
}
ISIN='INF200K01982'
CODE='101001'
PAPER='https://www.sbimf.com/docs/default-source/scheme-factsheets/sbi-gilt-fund-factsheet-december-2025.pdf'
EXTRACTS='captn3m0/historical-mf-data/af7c69e4edade2c0a9f31f0e85d70d996f830b21/data/'
CHECK_DATES=['2009-09-30','2010-09-30','2011-09-30','2014-03-31']
SPOT_HASH='26e686245389b112dd1f0c3e60c6019bf30cd477f72015bb88969c1b480221f4'


def get_file(name):
    path=LOCAL/name
    link,sha=ARCHIVES[name]
    if not path.exists():
        with urlopen(PREFIX+link,timeout=30) as response:
            raw=response.read(2000000)
        check(raw,sha)
        path.write_bytes(raw)
    raw=path.read_bytes()
    check(raw,sha)
    return raw


def spot_checks():
    path=LOCAL/'gilt-checks.csv'
    if not path.exists():
        subset=[]
        for d in CHECK_DATES:
            url=PREFIX+EXTRACTS+d.replace('-','/')+'.csv'
            with urlopen(url,timeout=30) as response:
                lines=response.read(5000000).decode('utf8').splitlines()
            matches=[line.strip() for line in lines if line.startswith(CODE+';')]
            if len(matches)!=1:
                raise ValueError('Missing or duplicate fund in archived AMFI report')
            subset.append(matches[0])
        raw='\n'.join(subset).encode()
        check(raw,SPOT_HASH)
        path.write_bytes(raw)
    raw=path.read_bytes()
    check(raw,SPOT_HASH)
    checks={}
    for d,row in zip(CHECK_DATES,csv.reader(io.StringIO(raw.decode()),delimiter=';'),strict=True):
        if row[0]!=CODE or row[2]!=ISIN or datetime.strptime(row[7],'%d-%b-%Y').date().isoformat()!=d:
            raise ValueError('Unexpected scheme or date in AMFI report')
        checks[d]=float(row[4])
    return checks


def sources():
    a=json.loads(get_file('gilt.json'))
    b=json.loads(get_file('gilt-recent.json'))
    info=a['info']
    if (info['schemeCode']!=CODE or info['isinGrowth']!=ISIN or
        b['meta']['isin']!=ISIN or str(b['meta']['amfiSchemeCode'])!=CODE or
        b['meta']['plan']!='regular' or b['meta']['option']!='growth'):
        raise ValueError('Gilt fund identity mismatch')
    ref={}
    for row in csv.DictReader(io.StringIO(get_file('gilt-early.csv').decode())):
        day=datetime.strptime(row['date'],'%d-%m-%Y').date().isoformat()
        ref[day]=float(row['nav'])
    ref.update(dict(b['series']))
    ref.update(spot_checks())
    return a['navs'],ref


def match(rows,navs,reference):
    # Use only same-month observations on or before the equity month-end.
    by_month={}
    for d,v in navs.items():
        if not math.isfinite(v) or v<=0:
            raise ValueError('Invalid NAV')
        by_month.setdefault(d[:7],[]).append(d)
    anchors=[]
    for row in rows:
        if row['month']<'2007-12':
            continue
        anchor=row['date']
        candidates=[d for d in by_month.get(row['month'],[]) if d<=anchor]
        if not candidates:
            raise ValueError('No NAV before '+anchor)
        observed=max(candidates)
        days=(date.fromisoformat(anchor)-date.fromisoformat(observed)).days
        if not 0<=days<=3:
            raise ValueError('Stale NAV at '+anchor)
        value=navs[observed]
        if reference.get(observed)!=value:
            raise ValueError('Unverified NAV on '+observed)
        anchors.append(dict(date=anchor,observed=observed,lag=days,nav=value))
    if len(anchors)!=217 or anchors[-1]['date']!='2025-12-31' or anchors[-1]['nav']!=66.3995:
        raise ValueError('Gilt history does not match coverage or December 2025 factsheet')
    for previous,current in zip(anchors,anchors[1:]):
        current['gilt_pct']=100*(current['nav']/previous['nav']-1)
    return anchors


def prepare(equity):
    anchors=match(equity,*sources())
    path=LOCAL/'gilt-monthly.csv'
    with path.open('w',encoding='utf8',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=anchors[1].keys())
        writer.writeheader()
        writer.writerows(anchors)
    returns=[row['gilt_pct'] for row in anchors[1:]]
    flags=[{k:row[k] for k in ['date','observed','lag']} for row in anchors if row['lag']]
    print('Verified',len(anchors),'NAVs with',len(flags),'earlier observations')
    return dict(start=2008,name='SBI Gilt Fund · Regular Growth',code=CODE,isin=ISIN,
                hash=hashlib.sha256(path.read_bytes()).hexdigest(),source=PAPER,
                months=[returns[i:i+12] for i in range(0,216,12)],gaps=flags,
                negative=sum(x<0 for x in returns),worst=min(returns),best=max(returns))