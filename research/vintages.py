"""Append-only directories for approved reference data, separate from training."""
import argparse
import csv
import hashlib
import io
import json
import math
import sqlite3
import tempfile
from contextlib import closing
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

if __package__:
    from . import monthly, prices, refresh
else:
    import monthly, prices, refresh

CPI = '90b7d70f01fc9e963da43ddfb598e75a03456205bfda729040728bebf904ffac'
SCHEMA = """
CREATE TABLE inputs (name TEXT PRIMARY KEY, sha256 TEXT NOT NULL);
CREATE TABLE observations (
 name TEXT REFERENCES inputs, observed TEXT, series TEXT, field TEXT,
 number_value REAL, text_value TEXT,
 PRIMARY KEY(name,observed,series,field),
 CHECK ((number_value IS NULL) != (text_value IS NULL))
) WITHOUT ROWID;
CREATE TABLE releases (
 period TEXT, released TEXT, stage TEXT, level REAL, yoy_pct REAL, source TEXT,
 PRIMARY KEY(period,released), UNIQUE(period,stage)
) WITHOUT ROWID;
"""
ORDER = dict(inputs='name',observations='name,observed,series,field',releases='period,released')


def parse_cpi(raw,levels):
    reader=csv.DictReader(io.StringIO(raw.decode('utf8')))
    if reader.fieldnames!=['period','stage','released','level','yoy_pct','source']:
        raise ValueError('Wrong CPI release columns')
    rows=[]
    for i,row in enumerate(reader):
        k=f'2025-{i//2+1:02}'
        stage=['provisional','final'][i%2]
        release=date.fromisoformat(row['released'])
        offset=i//2+1+i%2
        link=urlsplit(row['source'])
        if (None in row or (row['period'],row['stage'])!=(k,stage)
                or (release.year,release.month)!=(2025+offset//12,offset%12+1)
                or link.scheme!='https' or link.netloc not in ('mospi.gov.in','www.mospi.gov.in')):
            raise ValueError('Unexpected CPI month, date or publisher')
        level,yoy=float(row['level']),float(row['yoy_pct'])
        expected=100*(level/levels['2024-'+k[-2:]]-1)
        if not level>0 or not math.isfinite(yoy) or not math.isclose(expected,yoy,abs_tol=.005001):
            raise ValueError('CPI rate and level disagree')
        if i%2 and level!=levels[k]:
            raise ValueError('Final CPI differs from the retrospective series')
        if i and i%2==0 and rows[-1][1]!=row['released']:
            raise ValueError('Check paired releases')
        rows.append((k,row['released'],stage,level,yoy,row['source']))
    if len(rows)!=24:
        raise ValueError('Expected twelve release pairs')
    return rows


def normalize(root):
    raw=(root/'cpi-vintages.csv').read_bytes()
    monthly.check(raw,CPI)
    releases=parse_cpi(raw,{x[0]:x[1] for x in prices.read(root)})
    inputs=sorted({**refresh.PINS,'cpi-vintages.csv':CPI}.items())
    observations=[]
    for name in sorted(refresh.PINS):
        _,records=refresh.checked(root,name)
        for (day,series),values in sorted(records.items()):
            for field,v in sorted(values.items()):
                number,text=(None,v) if isinstance(v,str) else (v,None)
                observations.append((name,day,series,field,number,text))
    return dict(inputs=inputs,observations=observations,releases=releases)


def version(tables):
    return hashlib.sha256(json.dumps([1,tables],sort_keys=True,separators=(',',':'),
                                     allow_nan=False).encode()).hexdigest()


def read(path):
    with closing(sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)) as db:
        db.execute('BEGIN')
        if db.execute('PRAGMA integrity_check').fetchall()!=[('ok',)] or db.execute('PRAGMA foreign_key_check').fetchall():
            raise ValueError('Corrupt reference snapshot')
        tables={k:db.execute(f'SELECT * FROM {k} ORDER BY {order}').fetchall() for k,order in ORDER.items()}
    if version(tables)!=path.parent.name:
        raise ValueError('Reference snapshot fingerprint mismatch')
    return tables


def materialize(root,tables,check=False):
    key=version(tables)
    store=root/'vintages'
    target=store/key/'references.sqlite'
    if not target.exists() and not check:
        store.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=store) as tmp:
            stage=Path(tmp)/key
            stage.mkdir()
            file=stage/target.name
            with closing(sqlite3.connect(file)) as db:
                db.execute('PRAGMA foreign_keys=ON')
                db.executescript(SCHEMA)
                with db:
                    for k,width in [('inputs',2),('observations',6),('releases',6)]:
                        marks=','.join('?'*width)
                        db.executemany(f'INSERT INTO {k} VALUES ({marks})',tables[k])
            if read(file)!=tables:
                raise ValueError('Reference data changed on write')
            stage.rename(target.parent)
    if read(target)!=tables:
        raise ValueError('Reference store differs from the inputs')
    return key


def differences(before,after):
    result={}
    for table,n in [('inputs',1),('observations',4),('releases',2)]:
        a={r[:n]:r[n:] for r in before[table]}
        b={r[:n]:r[n:] for r in after[table]}
        result[table]=[dict(key=k,before=a.get(k),after=b.get(k))
                       for k in sorted(a.keys()|b.keys()) if a.get(k)!=b.get(k)]
    return result


def build(root,check=False):
    tables=normalize(root)
    key=materialize(root,tables,check)
    print('Verified reference snapshot',key,'with',len(tables['observations']),'values')
    return dict(version=key,fields=len(tables['observations']),sha256=CPI,
                releases=[dict(zip(('period','released','stage','level','yoy','source'),r)) for r in tables['releases']])


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true',help='Verify without creating a database')
    parser.add_argument('--diff',nargs=2,metavar=('OLD','NEW'),help='Compare two saved snapshot IDs')
    args=parser.parse_args()
    if args.diff:
        if any(len(k)!=64 or any(c not in '0123456789abcdef' for c in k) for k in args.diff):
            parser.error('Supply two complete SHA-256 identifiers')
        print(json.dumps(differences(*(read(monthly.LOCAL/'vintages'/k/'references.sqlite')
                                       for k in args.diff)),indent=2))
    else:
        build(monthly.LOCAL,args.check)
