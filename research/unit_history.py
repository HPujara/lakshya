"""Offline monthly NAV archive. Observation dates and comparison dates are distinct."""
from calendar import monthrange
from contextlib import closing
import csv
from datetime import date, datetime
from hashlib import sha256
import io
import json
from pathlib import Path
import sqlite3
import tempfile

if __package__:
    from . import monthly, references
else:
    import monthly, references

HISTORY = 'a74535ae14fbb8eb714c0b9067e5c73d1d8edf05f1b0043698b229333e474fa1'
AUGUST = 'a5926c83a2b72015eacb932f8688e121e56bf5e83e779728e9b8491d94eadef1'
MANAGERS = {'001003':'SBI','002003':'UTI','003005':'LIC','005001':'Kotak',
            '007001':'ICICI','008001':'HDFC','010001':'Aditya Birla','011001':'Tata',
            '012001':'Max Life','013001':'Axis','014001':'DSP'}
CODES = {'SM'+str(int(key)+i).zfill(6):(name,kind)
         for key,name in MANAGERS.items() for i,kind in enumerate('ECG')}
FUNDS = {'120716':('UTI Nifty 50 Index','INF789F01XA0'), '120503':('Axis ELSS','INF846K01EW2'),
         '122639':('Parag Parikh Flexi Cap','INF879O01027')}


def extract(folder):
    """Recreate the pinned CSV from two offline JSON archives."""
    parts = ['code,date,nav']
    for code in sorted(set(CODES)|set(FUNDS)):
        raw = json.loads((folder/(code+'.json')).read_bytes())
        if code in FUNDS:
            if (raw['info']['schemeCode'],raw['info']['isinGrowth'])!=(code,FUNDS[code][1]):
                raise ValueError('Fund identity mismatch')
            raw = raw['navs']
        else:
            raw = {datetime.strptime(d,'%m/%d/%Y').date().isoformat():v for d,v in raw.items()}
        selected = {}
        for day,v in sorted(raw.items()):
            if '2014-03-01'<=day<='2026-03-31':
                selected[day[:7]]=(day,float(v))
                if code in CODES and day=='2024-08-29':
                    selected['annual']=(day,float(v))
        for day,value in sorted(selected.values()):
            parts.append(f'{code},{day},{value:.4f}')
    return ('\n'.join(parts)+'\n').encode()


def month(day):
    d = date.fromisoformat(day)
    return 12*d.year+d.month


def parse(raw):
    items = csv.DictReader(io.StringIO(raw.decode()))
    if items.fieldnames!=['code','date','nav']:
        raise ValueError('Check archive header')
    series,anchors={},{}
    for row in items:
        code,day,nav=row['code'],row['date'],float(row['nav'])
        if None in row or code not in CODES and code not in FUNDS or not 0<nav<1e6:
            raise ValueError('Check scheme code and value')
        d=date.fromisoformat(day)
        if day!=d.isoformat() or not '2014-03-01'<=day<='2026-03-31':
            raise ValueError('Check observation date')
        if day=='2024-08-29' and code in CODES:
            if code in anchors:
                raise ValueError('Duplicate anniversary')
            anchors[code]=nav
            continue
        if d.day<24 and not (day=='2025-04-17' and code.startswith('SM012')):
            raise ValueError('Early month end')
        points=series.setdefault(code,[])
        if points and month(day)!=month(points[-1][0])+1:
            raise ValueError('Duplicate or missing month')
        points.append([day,nav])
    return series,anchors


def reconcile(series,anchors,aug,pensions):
    # Never use the anniversary observation as a second monthly deposit.
    checks=[]
    for row in csv.DictReader(io.StringIO(aug.decode())):
        code=row['code']
        name,kind=CODES[code]
        closes=dict(series[code])
        nav=closes['2025-08-29']
        def matches(start,total):
            # Four-decimal NAVs and two-decimal published returns have separate rounding.
            lo=100*((nav-.00005)/(start+.00005)-1)
            hi=100*((nav+.00005)/(start-.00005)-1)
            return lo-.005<=float(total)<=hi+.005
        days=[day for day,value in [(29,float(row['may29'])),(30,closes['2025-05-30'])]
              if matches(value,row['quarter'])]
        if kind!='E' or nav!=float(row['nav']) or not matches(anchors[code],row['year']) or len(days)!=1:
            raise ValueError('Review the August NPS report')
        checks.append([name,days[0]])
    if len(checks)!=10 or len({n for n,_ in checks})!=10:
        raise ValueError('Incomplete August overlap')
    gaps=[]
    for code,(name,kind) in CODES.items():
        annual=pensions['tier']['funds'].get(name)
        if annual is None:
            continue
        prices={d[:7]:v for d,v in series[code]}
        for year,reported in enumerate(annual[kind],2016):
            observed=100*(prices[f'{year+1}-03']/prices[f'{year}-03']-1)
            if abs(observed-reported)>.011:
                gaps.append([name,kind,year,reported,observed])
        if kind=='E':
            j=pensions['equity']['names'].index(name)
            for r in pensions['equity']['series']:
                if dict(series[code])[r['date']]!=r['nav'][j]:
                    raise ValueError('NPS disclosure mismatch')
    return dict(august=checks,gaps=gaps)


def save(root,items):
    records=[(u['code'],day,nav) for u in items for day,nav in u['points']]
    digest=sha256(json.dumps(records,separators=(',',':')).encode()).hexdigest()
    folder=root/'units'/digest
    folder.mkdir(parents=True,exist_ok=True)
    database=folder/'observations.sqlite'
    query='SELECT code,day,nav FROM observations ORDER BY code,day'
    if not database.exists():
        with tempfile.TemporaryDirectory(dir=folder) as tmp:
            staged=Path(tmp)/database.name
            with closing(sqlite3.connect(staged)) as db, db:
                db.execute('CREATE TABLE observations(code TEXT,day TEXT,nav REAL NOT NULL CHECK(nav>0), PRIMARY KEY(code,day))')
                db.executemany('INSERT INTO observations VALUES (?,?,?)',records)
            staged.replace(database)
    with closing(sqlite3.connect(database.as_uri()+'?mode=ro',uri=True)) as db:
        if db.execute(query).fetchall()!=sorted(records):
            raise ValueError('Unit archive mismatch')
    try:
        import pyarrow as pa
        import pyarrow.parquet as pq
    except ImportError:
        return digest
    target=folder/'observations.parquet'
    table=pa.table(dict(zip(['code','day','nav'],map(list,zip(*records)))))
    if not target.exists():
        with tempfile.TemporaryDirectory(dir=folder) as tmp:
            tmpfile=Path(tmp)/target.name
            pq.write_table(table,tmpfile)
            tmpfile.replace(target)
    if not table.equals(pq.read_table(target)):
        raise ValueError('Unit Parquet mismatch')
    try:
        import duckdb
    except ImportError:
        return digest
    with duckdb.connect(':memory:') as db:
        rows=db.execute('SELECT code,day,nav FROM read_parquet(?) ORDER BY code,day',[str(target)]).fetchall()
        if rows!=sorted(records):
            raise ValueError('DuckDB unit reconciliation failed')
    print('SQLite, Parquet and DuckDB agree on',len(records),'dated unit values')
    return digest


def build(root,pensions):
    source=root/'unit-sources'
    if source.is_dir():
        # Recheck any supplied daily snapshot even if the compact CSV already exists.
        candidate=extract(source)
        monthly.check(candidate,HISTORY)
        if not (root/'unit-history.csv').exists():
            (root/'unit-history.csv').write_bytes(candidate)
    raw=(root/'unit-history.csv').read_bytes()
    aug=(root/'august-check.csv').read_bytes()
    monthly.check(raw,HISTORY)
    monthly.check(aug,AUGUST)
    series,anchors=parse(raw)
    report=reconcile(series,anchors,aug,pensions)
    items=[]
    for code,points in series.items():
        name,kind=CODES[code] if code in CODES else (FUNDS[code][0],'MF')
        items.append(dict(code=code,name=name,kind=kind,points=points,closed=name=='Max Life'))
    for name,(code,isin,_,digest) in references.FUNDS.items():
        raw=(root/f'nav-{code}.json').read_bytes()
        monthly.check(raw,digest)
        records=json.loads(raw)
        if records['info']['isinGrowth']!=isin:
            raise ValueError('Check ETF identifier')
        points={}
        for day,nav in sorted(records['navs'].items()):
            if '2014-03-01'<=day<='2026-03-31':
                if not 0<float(nav)<1e6:
                    raise ValueError('Check ETF value')
                points[day[:7]]=[day,float(nav)]
        items.append(dict(code=code,name=name,kind='ETF',points=list(points.values()),closed=False))
    return dict(items=items,report=report,version=save(root,items))


if __name__=='__main__':
    # Inputs are staged separately from the approved history.
    expected=extract(monthly.LOCAL/'unit-sources')
    monthly.check(expected,HISTORY)
    output=monthly.LOCAL/'unit-history.csv'
    if output.exists() and output.read_bytes()!=expected:
        raise ValueError('Preserve and review the existing local version')
    output.write_bytes(expected)
