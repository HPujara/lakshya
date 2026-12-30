"""Separate annual index, ETF price and month-end net asset value observations."""
import csv
import io
import json
import math
from calendar import monthrange
from datetime import date, datetime
from urllib.request import urlopen

if __package__:
    from . import monthly, gilt
else:
    import monthly, gilt

ANNUAL = '7b1846c7960a86b44b65ee024318a8dd21881b6174d9eb9e9a1f4f2ec222b812'
SPOT = '688b881b69b46398863d1176a1ec3ac56f41d8a4d5a5790c84fa610913f6e5e3'
NAVS = 'https://raw.githubusercontent.com/paganwinter/mf-data/740da5495a539206c3b59ff780fa1d1374fe9509/data/navs/'
INDICES = {'nifty50':'Nifty 50', 'next50':'Nifty Next 50', 'nifty100':'Nifty 100',
           'nifty500':'Nifty 500', 'mid150':'Nifty Midcap 150', 'small250':'Nifty Smallcap 250'}
LINKS = {'NIFTYBEES':'nifty50', 'JUNIORBEES':'next50', 'MID150BEES':'mid150', 'HDFCSML250':'small250'}
# Scheme code, snapshot ISIN, first December anchor, SHA-256
FUNDS = {
    'NIFTYBEES': ('140084','INF204KB14I2',2016,'3618fd13f814712827e67c7cdf4af78c558228ca5b168e9ff3358b1807178c85'),
    'JUNIORBEES': ('140085','INF732E01045',2016,'13a2ee29e9bcbd28f9c0851e679b5422fd620d870612047957b532c15fe1071e'),
    'HDFCSENSEX': ('135854','INF179KC1HX2',2018,'ed211874e55830b7cb41534e5a4919051f0e59e3efe7347f4861c9615f02e5b2'),
    'MID150BEES': ('146271','INF204KB1V68',2019,'2e3ff8825f799fd88d481d74249da471cef3a9b6335c9f4020d9dc4c8ddd2364'),
    'HDFCSML250': ('151375','INF179KC1FB2',2023,'9d429652dd097ad0c9731827f9e127fd6184a6124eab2342153b7537bab157c1'),
    'GOLDBEES': ('140088','INF204KB17I5',2016,'72f19b2f236d242cd268395d9b9b4ceb312fe463aa978f09668df40145f39461'),
    'SILVERBEES': ('149758','INF204KC1402',2022,'380aaa0c3a81761c0399d45fc8536199b0924667bc32d89850e605d9c5e6b3ad')
}
# First month-end reporting on the new unit basis. Do not apply to daily quotes.
SPLITS = {'NIFTYBEES': [('2019-12',10)], 'GOLDBEES': [('2019-12',100)],
          'HDFCSENSEX': [('2021-02',10),('2024-02',10)]}
DATES = ['2016-12-30','2017-12-29','2018-12-31','2019-08-30','2019-12-31','2020-03-31',
         '2020-12-31','2021-12-31','2022-12-30','2023-12-29',
         '2024-06-28','2024-12-31','2025-01-31','2025-03-28','2025-06-30','2025-09-30','2025-12-31']


def annual(raw, rows):
    observed = csv.DictReader(io.StringIO(raw.decode('utf8')))
    if observed.fieldnames != ['year',*INDICES]:
        raise ValueError('Check index columns')
    points = list(observed)
    if [int(v['year']) for v in points] != list(range(2006,2026)):
        raise ValueError('Expected completed index years 2006–2025')
    panel = {key:[] for key in INDICES}
    for row in points:
        if None in row:
            raise ValueError('Unexpected index column')
        for key in INDICES:
            value = float(row[key])
            if not -100 < value < 300:
                raise ValueError('Invalid annual return')
            panel[key].append(value)
        months = [m for m in rows if m['month'][:4]==row['year']]
        expected = [row['year']+f'-{i:02}' for i in range(1,13)]
        if [m['month'] for m in months]!=expected:
            raise ValueError('Missing or repeated equity months')
        growth = math.prod(1+float(m['total_return_pct'])/100 for m in months)
        if not math.isclose(100*(growth-1),panel['nifty50'][-1],abs_tol=.005001):
            raise ValueError('Annual equity reference mismatch in '+row['year'])
    return dict(start=2006, end=2025, labels=INDICES, returns=panel, sha256=ANNUAL)


# Month-end dashboard labels can be later than the final trading day.
DASHBOARDS = 'd89a99fef59b912d26af1e54fa47f2f7dddd145ef536e2fa4815ec21127b5fdc'
WINDOWS = 'f139262c347d115280eb6dd7e153ac7e94ac86cd6b5cad3c1ec017898035dcb5'
RATES = '743b2dfa408e8823c6c89a95713900b68543cecc573e15f5963fde1f5279169e'


def records(raw, fields):
    reader = csv.DictReader(io.StringIO(raw.decode('utf8')))
    if reader.fieldnames != fields:
        raise ValueError('Unexpected reference columns')
    for row in reader:
        if None in row or None in row.values():
            raise ValueError('Incomplete reference row')
        yield row


def match_window(points, reported, n):
    # Use the full interval implied by rounding each input and output to 0.01 pp.
    for key in INDICES:
        values = [p['returns'][key] for p in points[-n:]]
        low, high = [100*(math.prod(1+(x+delta)/100 for x in values)-1)
                     for delta in (-.005,.005)]
        if not low-.005001 <= float(reported[key]) <= high+.005001:
            raise ValueError(f'{key} {n}-month return outside rounding bounds')


def history(raw, windows, policy, rows, indices):
    changes = []
    for row in records(policy, ['announcement','repo_pct']):
        day = date.fromisoformat(row['announcement']).isoformat()
        rate = float(row['repo_pct'])
        if not 0 < rate < 20 or (changes and (day <= changes[-1][0] or rate == changes[-1][1])):
            raise ValueError('Invalid repo change')
        changes.append((day, rate))
    if not changes or changes[0][0] > '2023-05-31' or changes[-1][0] > '2025-12-31':
        raise ValueError('Check repo coverage')

    observations = list(records(raw, ['dashboard', *INDICES]))
    anchors = list(records(windows, ['dashboard','months', *INDICES]))
    calendar = [r for r in rows if '2023-05' <= r['month'] <= '2025-12']
    if len(observations) != 31 or len(calendar) != 32:
        raise ValueError('Expected 31 months and the preceding close')
    points = []
    checked = 0
    for i, obs in enumerate(observations):
        start, end = calendar[i:i+2]
        year, month = 2023+(i+5)//12, (i+5)%12+1
        label = date(year, month, monthrange(year,month)[1]).isoformat()
        if (label != obs['dashboard'] or end['month'] != label[:7]
                or end['date'][:7] != end['month'] or start['date'][:7] != start['month']
                or start['date'] >= end['date']):
            raise ValueError('Dashboard and trading calendar disagree')
        values = {k:float(obs[k]) for k in INDICES}
        if any(not -100 < v < 300 for v in values.values()):
            raise ValueError('Invalid monthly return')
        if not math.isclose(values['nifty50'],float(end['total_return_pct']),abs_tol=.005001):
            raise ValueError('Monthly Nifty 50 reference mismatch on '+label)
        at_open = [rate for day,rate in changes if day <= start['date']]
        if not at_open:
            raise ValueError('Missing opening repo rate')
        day,rate = next(pair for pair in reversed(changes) if pair[0] <= end['date'])
        points.append(dict(dashboard=label, date=end['date'], previous=start['date'],
                           returns=values, since=day, repo=rate, prior=at_open[-1]))
        for n in (3,12):
            if len(points) < n:
                continue
            if checked >= len(anchors) or (anchors[checked]['dashboard'],anchors[checked]['months']) != (label,str(n)):
                raise ValueError('Missing or misordered return window')
            match_window(points, anchors[checked], n)
            checked += 1
            if n == 12 and month == 12:
                annual_row = {k:indices['returns'][k][year-indices['start']] for k in INDICES}
                match_window(points, annual_row, n)
    if checked != len(anchors):
        raise ValueError('Unused return windows')
    print('Matched',len(points),'index months and',checked*len(INDICES),'rolling returns')
    return dict(points=points, sha256=DASHBOARDS, windowHash=WINDOWS, repoHash=RATES)


TRUSTS = 'bea2d83563bce6cc5055b5344e407accf503dcfad392f398c667f041d2cb6836'
FX = 'a97a08826a2d3aa6d85608087d40021fdab2d249cecab8144fac4e6f090dee1d'
TRUST_COLUMNS = ['dashboard','one','three','twelve']
FX_COLUMNS = ['period','inr_per_usd']


def trust_returns(raw, points):
    observations = list(records(raw, TRUST_COLUMNS))
    if len(observations) != 31:
        raise ValueError('Expected 31 trust index observations')
    changes = []
    checks = 0
    for row, point in zip(observations, points, strict=True):
        if row['dashboard'] != point['dashboard']:
            raise ValueError('Mismatched trust index month')
        if not all(-100 < float(row[k]) < 300 for k in TRUST_COLUMNS[1:]):
            raise ValueError('Invalid trust index return')
        changes.append(float(row['one']))
        for n, field in [(3,'three'),(12,'twelve')]:
            if len(changes) < n:
                continue
            lo, hi = [100*(math.prod(1+(x+d)/100 for x in changes[-n:])-1) for d in (-.005,.005)]
            if not lo-.005001 <= float(row[field]) <= hi+.005001:
                raise ValueError(f'Trust index {n}-month mismatch on '+row['dashboard'])
            checks += 1
    print('Matched', len(changes), 'trust index returns and', checks, 'rolling windows')
    return changes


def exchange_rates(raw):
    months = []
    for i, row in enumerate(records(raw, FX_COLUMNS)):
        expected = date(2005+(i+11)//12,(i+11)%12+1,1).isoformat()
        rate = float(row['inr_per_usd'])
        if expected != row['period'] or not 0 < rate < 1000:
            raise ValueError('Invalid monthly INR/USD observation')
        months.append([expected[:7],rate])
    if len(months) != 241:
        raise ValueError('Expected December 2005 through December 2025')
    return dict(months=months,sha256=FX,source='https://fred.stlouisfed.org/series/EXINUS')


def build_history(rows, indices):
    files = []
    for name, sha in [('index-monthly',DASHBOARDS), ('index-windows',WINDOWS), ('repo-changes',RATES)]:
        raw = (monthly.LOCAL/(name+'.csv')).read_bytes()
        monthly.check(raw,sha)
        files.append(raw)
    result = history(*files,rows,indices)
    raw = (monthly.LOCAL/'nifty-trusts.csv').read_bytes()
    monthly.check(raw, TRUSTS)
    changes = trust_returns(raw, result['points'])
    for item, change in zip(result['points'], changes, strict=True):
        item['returns']['trusts'] = change
    result['labels'] = {**INDICES,'trusts':'Nifty REITs & InvITs'}
    result['trustHash'] = TRUSTS
    return result


def spot_file():
    path = monthly.LOCAL/'nav-spot.csv'
    if not path.exists():
        subset = []
        for d in DATES:
            codes = {code for code,_,first,_ in FUNDS.values() if d[:7]>=f'{first}-12'}
            url = gilt.PREFIX+gilt.EXTRACTS+d.replace('-','/')+'.csv'
            with urlopen(url,timeout=30) as response:
                lines = response.read(5_000_000).decode('utf8').splitlines()
            subset.extend(line for line in lines if line.split(';',1)[0] in codes)
        raw = ('\n'.join(subset)+'\n').encode()
        monthly.check(raw,SPOT)
        with path.open('xb') as out:
            out.write(raw)
    raw = path.read_bytes()
    monthly.check(raw,SPOT)
    return raw


def parse_checks(raw):
    refs = {item[0]:{} for item in FUNDS.values()}
    ids = {item[0]:item[1] for item in FUNDS.values()}
    for row in csv.reader(io.StringIO(raw.decode()),delimiter=';'):
        if len(row)!=8 or row[0] not in ids:
            raise ValueError('Unknown NAV report format or scheme')
        code = row[0]
        day = datetime.strptime(row[7],'%d-%b-%Y').date().isoformat()
        # The archived report's schema changed between June and September 2025.
        col = 2 if day<'2025-09-30' else 4
        if row[col]!=ids[code] or day in refs[code]:
            raise ValueError('Unexpected ISIN or duplicate report row')
        value = float(row[col+2])
        if not math.isfinite(value) or value<=0:
            raise ValueError('Invalid reference value')
        refs[code][day] = value
    for code,_,first,_ in FUNDS.values():
        if sorted(refs[code]) != [d for d in DATES if d[:7]>=f'{first}-12']:
            raise ValueError('Incomplete NAV check dates')
    return refs


def get_nav(code,sha):
    path = monthly.LOCAL/('nav-'+code+'.json')
    if not path.exists():
        with urlopen(NAVS+code+'.json',timeout=30) as res:
            raw = res.read(1_000_000)
        monthly.check(raw,sha)
        with path.open('xb') as out:
            out.write(raw)
    raw = path.read_bytes()
    monthly.check(raw,sha)
    return json.loads(raw)


def align(symbol, fund, archive, dates, checks):
    code,isin,first,sha = FUNDS[symbol]
    info,navs = archive['info'],archive['navs']
    if (info['schemeCode'],info['isinGrowth'],info['navCount']) != (code,isin,len(navs)):
        raise ValueError('NAV history identity mismatch')
    if any(navs.get(d)!=v for d,v in checks.items()):
        raise ValueError('NAV archives disagree for '+symbol)
    start = 12*(first+1-fund['start'])
    days = dates[(first-2006)*12+11:]
    closes = fund['closes'][start:]
    if start<0 or len(days)!=(2025-first)*12+1 or len(days)!=len(closes):
        raise ValueError('Unexpected NAV coverage')
    panel = []
    for day,price in zip(days,closes,strict=True):
        value = navs.get(day)
        if not isinstance(value,(int,float)) or not math.isfinite(value) or value<=0:
            raise ValueError('Missing exact-date NAV on '+day)
        factor = math.prod(n for month,n in SPLITS.get(symbol,[]) if day[:7]<month)
        nav = value/factor
        gap = 100*(price/nav-1)
        if not math.isfinite(gap) or abs(gap)>10:
            raise ValueError('Review unit basis or large price divergence on '+day)
        panel.append(dict(date=day,close=price,reported=value,factor=factor,nav=nav,
                          premium=gap,checked=day in checks))
    if sum(r['checked'] for r in panel)!=len(checks):
        raise ValueError('An archived check falls outside the comparison dates')
    return dict(code=code,isin=isin,start=first+1,observations=panel,sha256=sha,priceHash=fund['sha256'],
                source=NAVS+code+'.json',benchmark=LINKS.get(symbol))


def prepare(rows,funds):
    raw = (monthly.LOCAL/'index-annual.csv').read_bytes()
    monthly.check(raw,ANNUAL)
    indices = annual(raw,rows)
    checks = parse_checks(spot_file())
    dates = [r['date'] for r in rows]
    for i,d in enumerate(dates):
        day = date.fromisoformat(d)
        if (day.year,day.month)!=(2006+i//12,i%12+1):
            raise ValueError('Invalid market calendar')
    nav = {k:align(k,funds[k],get_nav(code,sha),dates,checks[code])
           for k,(code,_,_,sha) in FUNDS.items()}
    print('Matched',sum(len(s['observations']) for s in nav.values()),'dated ETF closes to NAVs')
    raw = (monthly.LOCAL/'fx-inr.csv').read_bytes()
    monthly.check(raw, FX)
    return dict(indices=indices,funds=nav,checks=SPOT,history=build_history(rows, indices),fx=exchange_rates(raw))
