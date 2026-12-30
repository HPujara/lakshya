"""Compare monthly NSE debt dashboards and matched gold ETF closes, without splicing histories."""
import math

if __package__:
    from . import etfs, monthly, references
else:
    import etfs, monthly, references

BONDS = '35b46556cad06eaa240c09a358451216a7b3b5ee5c9523ddd6a4609bc550c354'
HDFC = '827f082d222f82398d9fdfe558f5cfac3ab5ae38090e28dd351801506f4e39f1'
LABELS = dict(gov='Nifty All Duration G-Sec', short='Nifty Short Duration G-Sec',
              long='Nifty Long Duration G-Sec', corp='Nifty Corporate Bond', bill='Nifty 91 Day T-Bill')
FIELDS = 'dashboard series yield_pct modified_years one three six twelve'.split()


def debt(raw, points):
    records = list(references.records(raw, FIELDS))
    if len(points) != 31 or len(records) != len(points)*len(LABELS):
        raise ValueError('Incomplete debt dashboard')
    series = {k:[] for k in LABELS}
    checks = 0
    for i, row in enumerate(records):
        key = list(LABELS)[i % len(LABELS)]
        if row['series'] != key or row['dashboard'] != points[i//len(LABELS)]['dashboard']:
            raise ValueError('Unexpected index or dashboard date')
        values = [float(row[k]) for k in FIELDS[2:]]
        if not (0 < values[0] < 30 and 0 < values[1] < 50 and all(-100 < v < 100 for v in values[2:])):
            raise ValueError('Check debt yield, duration and returns')
        series[key].append(dict(ytm=values[0], duration=values[1], pct=values[2]))
        for n, published in zip((3,6,12),values[3:]):
            if len(series[key]) < n:
                continue
            bounds = [100*(math.prod(1+(p['pct']+delta)/100 for p in series[key][-n:])-1)
                      for delta in (-.005,.005)]
            if not bounds[0]-.005001 <= published <= bounds[1]+.005001:
                raise ValueError(f'Check {key} rolling {n}-month return')
            checks += 1
    return series, checks


def prepare(rows, data):
    raw = (monthly.LOCAL/'bond-dashboard.csv').read_bytes()
    monthly.check(raw,BONDS)
    points = data['references']['history']['points']
    series, checks = debt(raw,points)
    calendar = {r['month']:r['date'] for r in rows}
    hdfc = etfs.align(etfs.snapshot('HDFCGOLD',HDFC),calendar,2011)
    bees = data['etfs']['GOLDBEES']
    dates = [r['date'] for r in rows if '2010-12' <= r['month'] <= '2025-12']
    if len(dates) != 181 or hdfc['first'] != dates[0] or hdfc['last'] != bees['last']:
        raise ValueError('Check gold ETF overlap')
    gold = [dict(date=d,hdfc=a,bees=b) for d,a,b in zip(dates,hdfc['closes'],bees['closes'][-181:],strict=True)]
    gilt = data['gilt']
    gaps = {g['date'] for g in gilt['gaps']}
    debt_rows = []
    for i,p in enumerate(points):
        d = p['date']
        if d in gaps or p['previous'] in gaps or d != dates[i-31]:
            raise ValueError('Unmatched gilt fund NAV date')
        fund = gilt['months'][int(d[:4])-gilt['start']][int(d[5:7])-1]
        debt_rows.append(dict(date=d, dashboard=p['dashboard'], gilt=fund,
                              **{k:values[i] for k,values in series.items()}))
    print('Matched',len(gold)-1,'gold months and',checks,'debt return windows')
    return dict(labels=LABELS, debt=debt_rows, gold=gold, checks=checks,
                bondHash=BONDS, hdfcHash=HDFC, beesHash=bees['sha256'], giltHash=gilt['hash'])
