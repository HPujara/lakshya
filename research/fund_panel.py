"""Build point-in-time examples from an immutable AMFI-derived JSON snapshot."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import sqlite3
from urllib.request import urlopen

import numpy as np
import pandas as pd

ROOT=Path(__file__).resolve().parents[1]
STORE=ROOT/'data/local/v5'
PIN='740da5495a539206c3b59ff780fa1d1374fe9509'
BASE=f'https://raw.githubusercontent.com/paganwinter/mf-data/{PIN}/data/'
CATEGORY={'Equity Scheme':'E','Debt Scheme':'D','Hybrid Scheme':'H','Growth':'E','ELSS':'E','Balanced':'H',
          'Income':'D','Gilt':'D','Liquid':'D','Floating Rate':'D','Money Market':'D'}
WIND={'100499','107247','112304','113135','116153'}
MERGERS={'100998':'2022-01-14','111381':'2021-12-31','129988':'2016-11-25'}
FEATURES=['vol21','vol63','vol126','vol252','downside','momentum21','momentum63','momentum126','momentum252',
          'drawdown','worst252','daysFromPeak','age','tail','equity','hybrid']
SEQ=[f'm{i}' for i in range(12)]
END='2026-11-30'


def select(funds):
    candidates=[]
    for x in funds:
        name=x['schemeName'].lower()
        if (x['scheme'] in CATEGORY and x['navCount']>=520 and x['navOldestDate']<'2024-01'
                and x['navLatestDate']>='2009-01' and 'growth' in name and not
                re.search(r'\b(div|dividend|idcw|bonus|segregated|reinvestment|direct|dir|institutional|inst|institution)\b',name)):
            candidates.append(x)
    chosen=set(WIND)
    for g,n in [('E',230),('D',200),('H',130)]:
        pool=sorted([x for x in candidates if CATEGORY[x['scheme']]==g],
                    key=lambda x:(int(x['schemeCode'])*2654435761)%2**32)
        early=[x for x in pool if x['navLatestDate']<'2026-03-01'][:int(.3*n)]
        other=[x for x in pool if x['navLatestDate']>='2026-03-01'][:n-len(early)]
        chosen.update(x['schemeCode'] for x in early+other)
    return sorted(chosen)


def acquire(root=STORE):
    # Explicit snapshot import only. A failed file never replaces an existing one.
    path=root/'nav'
    path.mkdir(parents=True,exist_ok=True)
    with urlopen(BASE+'funds-all.json',timeout=90) as r:
        funds=json.load(r)['funds']
    for code in select(funds):
        target=path/(code+'.json')
        if not target.exists():
            with urlopen(BASE+'navs/'+code+'.json',timeout=45) as r:
                raw=r.read()
            read(raw,code)
            temp=target.with_suffix('.pending')
            temp.write_bytes(raw)
            temp.replace(target)


def unique(pairs):
    out=dict(pairs)
    if len(out)!=len(pairs):
        raise ValueError('Duplicate observation or key')
    return out


def read(raw,code):
    item=json.loads(raw,object_pairs_hook=unique)
    info=item['info']
    nav=item['navs']
    if info['schemeCode']!=code or len(nav)!=info['navCount'] or min(nav)!=info['navOldestDate'] or max(nav)!=info['navLatestDate']:
        raise ValueError('Inconsistent source identity '+code)
    return info,nav


def loss(path):
    return float(np.max(1-path/np.maximum.accumulate(path)))


def examples(days,values,group):
    # Prices at the origin are included as the first possible high-water mark.
    days=np.asarray(days,dtype='datetime64[D]')
    values=np.asarray(values,dtype=float)
    if len(days)!=len(values) or not np.isfinite(values).all() or (values<=0).any() or (np.diff(days).astype(int)<=0).any():
        raise ValueError('Expected strictly ordered, positive observations')
    changes=values[1:]/values[:-1]-1
    breaks=np.r_[0,np.cumsum((np.diff(days).astype(int)>12)|(changes<-.45)|(changes>.80))]
    months=days.astype('datetime64[M]')
    origins=np.r_[np.flatnonzero(months[1:]!=months[:-1]),len(days)-1]
    rows=[]
    for i in origins:
        if i<252 or breaks[i]!=breaks[i-252]:
            continue
        month_end=(months[i]+np.timedelta64(1,'M')).astype('datetime64[D]')-np.timedelta64(1,'D')
        if int((month_end-days[i]).astype(int))>7:
            continue
        past=values[i-252:i+1]
        r=changes[i-252:i]
        feat=[float(r[-n:].std()*np.sqrt(252)) for n in [21,63,126,252]]
        feat+=[float(np.sqrt(252*np.mean(np.minimum(r,0)**2)))]
        feat+=[float(past[-1]/past[-n-1]-1) for n in [21,63,126,252]]
        feat+=[float(1-past[-1]/past.max()),loss(past),int(np.argmax(past[::-1])),
               float((days[i]-days[0]).astype(int)/365.25),float(np.min(r)),int(group=='E'),int(group=='H')]
        sampled=past[::21]
        seq=sampled[1:]/sampled[:-1]-1
        end=(months[i]+np.timedelta64(13,'M')).astype('datetime64[D]')-np.timedelta64(1,'D')
        j=int(days.searchsorted(end,side='right'))-1
        valid=(j-i>=200 and int((end-days[j]).astype(int))<=7 and breaks[i]==breaks[j])
        target=loss(values[i:j+1]) if valid else None
        rows.append((str(days[i]),str(end),target,*feat,*seq))
    return rows


def build(root=STORE):
    records=[]
    inventory=[]
    for f in sorted((root/'nav').glob('*.json')):
        code=f.stem
        info,nav=read(f.read_bytes(),code)
        category='D' if code in WIND else CATEGORY[info['scheme']]
        stop='2020-04-23' if code in WIND else MERGERS.get(code,END)
        days=sorted(d for d in nav if d<=stop)
        values=np.array([float(nav[d]) for d in days])
        bad=~np.isfinite(values)|(values<=0)
        if bad.any():
            days=[d for d,b in zip(days,bad) if not b]
            values=values[~bad]
        rows=examples(days,values,category) if len(days)>252 else []
        status=('wind-down' if code in WIND else 'merger' if code in MERGERS else
                'ended or missing' if days[-1]<'2026-11-24' else 'observed')
        fingerprint=sha256(json.dumps(sorted((d,float(v)) for d,v in nav.items()),separators=(',',':')).encode()).hexdigest()
        inventory.append((code,info['schemeName'],info['amc'],category,status,len(nav),len(days),int(bad.sum()),
                          days[0],days[-1],len(rows),sum(x[2] is not None for x in rows),fingerprint))
        records.extend((code,category,*row) for row in rows)
    catalog=pd.DataFrame(inventory,columns=['code','name','amc','category','status','raw','used','bad','first','last','origins','labels','sha256'])
    panel=pd.DataFrame(records,columns=['code','category','day','until','target',*FEATURES,*SEQ])
    if catalog.empty or panel.empty:
        raise ValueError('Missing NAV archive')
    digest=sha256(json.dumps(inventory).encode()).hexdigest()
    dest=root/'panels'/digest
    dest.mkdir(parents=True,exist_ok=True)
    path=dest/'risk.sqlite'
    with sqlite3.connect(path) as db:
        for name,df in [('funds',catalog),('examples',panel)]:
            df.to_sql(name,db,if_exists='replace',index=False)
        db.execute('CREATE UNIQUE INDEX origins ON examples(code,day)')
        db.execute('CREATE UNIQUE INDEX schemes ON funds(code)')
    (root/'current.txt').write_text(digest)
    print(digest,len(panel),catalog[['raw','used','bad','origins','labels']].sum().to_dict())
    print(catalog.groupby(['category','status']).size())
    return dest


def load(root=STORE):
    path=root/'panels'/(root/'current.txt').read_text().strip()
    with sqlite3.connect((path/'risk.sqlite').as_uri()+'?mode=ro',uri=True) as db:
        return path,pd.read_sql('select * from funds',db),pd.read_sql('select * from examples order by day,code',db)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--acquire',action='store_true')
    if parser.parse_args().acquire:
        acquire()
    build()
