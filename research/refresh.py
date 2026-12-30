"""Inspect pinned market references or compare an isolated set of replacement files."""
import argparse
import csv
from datetime import date, datetime
from hashlib import sha256
import io
import json
import math
from pathlib import Path

if __package__:
    from . import benchmarks, etfs, monthly, references as ref
else:
    import benchmarks, etfs, monthly, references as ref

CUTOFF = '2025-12-31'
SCHEMES = {code:isin for code,isin,_,_ in ref.FUNDS.values()}
PRICES = {k.lower()+'.csv':v[2] for k,v in etfs.FUNDS.items()}
PRICES['hdfcgold.csv'] = benchmarks.HDFC
PINS = {**PRICES, **{'nav-'+code+'.json':sha for code,_,_,sha in ref.FUNDS.values()},
        'nav-spot.csv':ref.SPOT,'index-annual.csv':ref.ANNUAL,'index-monthly.csv':ref.DASHBOARDS,
        'index-windows.csv':ref.WINDOWS,'repo-changes.csv':ref.RATES,'bond-dashboard.csv':benchmarks.BONDS,
        'fx-inr.csv':ref.FX,'nifty-trusts.csv':ref.TRUSTS}
HEADERS = {'index-annual.csv':['year',*ref.INDICES], 'index-monthly.csv':['dashboard',*ref.INDICES],
           'index-windows.csv':['dashboard','months',*ref.INDICES], 'repo-changes.csv':['announcement','repo_pct'],
           'bond-dashboard.csv':benchmarks.FIELDS,
           'fx-inr.csv':ref.FX_COLUMNS,'nifty-trusts.csv':ref.TRUST_COLUMNS}


def unique(items):
    result = {}
    for key,value in items:
        if key in result:
            raise ValueError('Duplicate key in NAV archive')
        result[key] = value
    return result


def value(number,positive=False):
    if isinstance(number,bool) or not isinstance(number,(int,float,str)):
        raise ValueError('Expected a numeric observation')
    v = float(number)
    if not math.isfinite(v) or (positive and v<=0):
        raise ValueError('Invalid market observation')
    return v


def parse(name,raw):
    if name not in PINS:
        raise ValueError('Unrecognised input file')
    records = {}
    def add(day,series,values):
        if date.fromisoformat(day).isoformat()!=day:
            raise ValueError('Expected an ISO date')
        key=(day,series)
        if key in records:
            raise ValueError('Duplicate observation in '+name+' on '+day)
        records[key] = values

    if name.endswith('.json'):
        code=name[4:-5]
        archive=json.loads(raw,object_pairs_hook=unique)
        info,navs=archive['info'],archive['navs']
        if (info['schemeCode'],info['isinGrowth'],info['navCount'])!=(code,SCHEMES[code],len(navs)):
            raise ValueError('Unexpected NAV identity or count')
        for day,nav in navs.items():
            add(day,code,{'nav':value(nav,True)})
    elif name=='nav-spot.csv':
        for row in csv.reader(io.StringIO(raw.decode('utf8')),delimiter=';'):
            if len(row)!=8 or row[0] not in SCHEMES:
                raise ValueError('Unknown NAV check format')
            day=datetime.strptime(row[7],'%d-%b-%Y').date().isoformat()
            col=2 if day<'2025-09-30' else 4
            if row[col]!=SCHEMES[row[0]]:
                raise ValueError('Mismatched scheme identifier')
            add(day,row[0],{'nav':value(row[col+2],True)})
    else:
        fields = etfs.HEADER if name in PRICES else HEADERS[name]
        for row in ref.records(raw.removeprefix(b'\xef\xbb\xbf'),fields):
            if name in PRICES:
                add(row['Date'],'',{'close':value(row['Close'],True),'series':row['Series']})
                continue
            day=row[fields[0]]
            if fields[0]=='year':
                day+='-12-31'
            series=row.get('months',row.get('series',''))
            if 'series' in row and series not in benchmarks.LABELS:
                raise ValueError('Unknown bond index')
            if 'months' in row and series not in ('3','12'):
                raise ValueError('Unknown trailing period')
            add(day,series,{k:value(row[k]) for k in fields[1:] if k not in ('series','months')})
    if not records:
        raise ValueError('Empty reference file '+name)
    return records


def checked(root,name):
    raw=(root/name).read_bytes()
    monthly.check(raw,PINS[name])
    return raw,parse(name,raw)


def catalog(root):
    files=[]
    for name in sorted(PINS):
        raw,records=checked(root,name)
        dates=[day for day,_ in records]
        files.append(dict(name=name,sha256=PINS[name],bytes=len(raw),rows=len(dates),
                          first=min(dates),last=max(dates),after=sum(d>CUTOFF for d in dates)))
    digest=sha256(json.dumps(files,sort_keys=True,separators=(',',':')).encode()).hexdigest()
    return dict(cutoff=CUTOFF,files=files,fingerprint=digest)


def changes(old,new):
    differences=[]
    for key in sorted(old.keys()|new.keys()):
        before,after=old.get(key),new.get(key)
        if before==after:
            continue
        kind='added' if before is None else 'removed' if after is None else 'revised'
        fields=sorted(k for k in (before or after) if not before or not after or before[k]!=after[k])
        differences.append(dict(date=key[0],series=key[1],change=kind,fields=fields,
                                throughCutoff=key[0]<=CUTOFF))
    return differences


def compare(root,candidate):
    if not candidate.is_dir() or root.resolve()==candidate.resolve():
        raise ValueError('Use a separate folder of candidate files')
    paths=sorted(candidate.iterdir())
    if not paths or any(p.name not in PINS or not p.is_file() or p.is_symlink() for p in paths):
        raise ValueError('Use only known reference filenames in the comparison folder')
    report=[]
    for path in paths:
        name=path.name
        original,old=checked(root,name)
        raw=path.read_bytes()
        new=parse(name,raw)
        diff=changes(old,new)
        status='identical' if raw==original else 'observations changed' if diff else 'other file changes'
        report.append(dict(name=name,status=status,baseline=PINS[name],candidate=sha256(raw).hexdigest(),
                           added=sum(r['change']=='added' for r in diff),
                           revised=sum(r['change']=='revised' for r in diff),
                           removed=sum(r['change']=='removed' for r in diff),
                           throughCutoff=sum(r['throughCutoff'] for r in diff),changes=diff))
    return dict(cutoff=CUTOFF,review=any(f['status']!='identical' for f in report),files=report)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compare',type=Path,help='Read candidate files without replacing existing inputs.')
    args=parser.parse_args()
    try:
        result=compare(monthly.LOCAL,args.compare) if args.compare else catalog(monthly.LOCAL)
    except (OSError,ValueError,KeyError,TypeError,IndexError,OverflowError,csv.Error) as error:
        parser.error(str(error))
    print(json.dumps(result,indent=2))
    return 1 if result.get('review') else 0


if __name__=='__main__':
    raise SystemExit(main())
