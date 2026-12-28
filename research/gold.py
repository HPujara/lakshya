"""Build an INR gold ETF market-price proxy for the age projection."""
import csv
import hashlib
import io
import math
from datetime import date
from urllib.request import urlopen

if __package__:
    from .monthly import LOCAL, check
else:
    from monthly import LOCAL, check

SOURCE='https://raw.githubusercontent.com/BennyThadikaran/eod2_data/dfe18a43816c013189d6e472f8966eb73a69a5da/daily/goldbees.csv'
SHA='4176dafec1970deca718cdcf129c570859917b3ce42ceb61aa29387d01031e20'


def raw_file():
    path=LOCAL/'goldbees.csv'
    if not path.exists():
        with urlopen(SOURCE,timeout=30) as res:
            raw=res.read(1000000)
        check(raw,SHA)
        path.write_bytes(raw)
    raw=path.read_bytes()
    check(raw,SHA)
    return raw


def closes(raw):
    rows=csv.DictReader(io.StringIO(raw.decode('utf8')))
    months={}
    prev=None
    for row in rows:
        d=date.fromisoformat(row['Date'])
        value=float(row['Close'])
        if not math.isfinite(value) or value<=0 or (prev and d<=prev):
            raise ValueError('Invalid closing price or trading date')
        if prev and (abs(value/last-1)>.20 or (d-prev).days>8):
            raise ValueError(f'Check gold price move or date gap on {d}')
        prev,last=d,value
        key=d.isoformat()[:7]
        count=months.get(key,('',0,0))[2]+1
        months[key]=(d.isoformat(),value,count)
    return months


def paired(equity):
    levels=closes(raw_file())
    last=None
    rows=[]
    for row in equity:
        month=row['month']
        if month<'2007-12':
            continue
        d,close,count=levels[month]
        if row['date']!=d or count<15:
            raise ValueError(f'Unmatched or incomplete gold month {month}')
        if last is not None:
            rows.append(dict(date=d,equity=row['total_return_pct'],gold=100*(close/last-1)))
        last=close
    if len(rows)!=216 or rows[-1]['date'][:7]!='2025-12':
        raise ValueError('Expected January 2008 to December 2025')
    path=LOCAL/'paired.csv'
    with path.open('w',encoding='utf8',newline='') as out:
        writer=csv.DictWriter(out,fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    print('Paired',len(rows),'equity and gold months')
    return dict(start=2008,months=[[r['gold'] for r in rows[i:i+12]] for i in range(0,len(rows),12)],
                hash=hashlib.sha256(path.read_bytes()).hexdigest(),source=SOURCE)