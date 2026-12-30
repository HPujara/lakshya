"""Pinned exchange-traded closing prices for a separate historical comparison."""
import csv
import hashlib
import io
import math
from datetime import date
from urllib.request import urlopen

if __package__:
    from . import gold, monthly
else:
    import gold, monthly

SOURCE = gold.SOURCE.rsplit('/', 1)[0] + '/'
END = 2025
# Inclusive first full calendar year. The preceding December is also required.
FUNDS = {
    'NIFTYBEES': ('Nifty 50', 2008, 'b23af50445959df416ef103f5c2e85026bcb8194bed87834655bae3b35cadfd9'),
    'JUNIORBEES': ('Nifty Next 50', 2008, '226dd3e5ba6e90c472c9526dbc2c55e2e94c3a3cba0df569d697978250610036'),
    'HDFCSENSEX': ('BSE Sensex', 2019, '966d45b208bd3132819ae30d31c1099257051a9ad8012b6c3b29820a3dbe9434'),
    'MID150BEES': ('Nifty Midcap 150', 2020, '44dc78a22ba3502f06554d20d4b2a513b94a21fe6879e47eb858cccc37c2456d'),
    'HDFCSML250': ('Nifty Smallcap 250', 2024, '0382906a214d5f3f2a04570dcaa7a31708f9367ab879632d9f3f6d7d6b357978'),
    'GOLDBEES': ('Gold', 2008, gold.SHA),
    'SILVERBEES': ('Silver', 2023, '4217125a4d2af9dbcae7dba2e9afeb2dc8a7b8d4a5f3fad6531b0d4e631ba401'),
}
HEADER = 'Date,Open,High,Low,Close,Volume,Series,TOTAL_TRADES,QTY_PER_TRADE,DLV_QTY'.split(',')


def snapshot(symbol, sha):
    name = symbol.lower()+'.csv'
    path = monthly.LOCAL/name
    if not path.exists():
        with urlopen(SOURCE+name, timeout=30) as response:
            raw = response.read(1_000_000)
        monthly.check(raw, sha)
        with path.open('xb') as f:
            f.write(raw)
    raw = path.read_bytes()
    monthly.check(raw, sha)
    return raw


def align(raw, calendar, start, end=END):
    rows = csv.DictReader(io.StringIO(raw.decode('utf-8-sig')))
    if rows.fieldnames != HEADER:
        raise ValueError('Unexpected ETF price schema')
    required = [f'{start-1}-12'] + [f'{y}-{m:02}' for y in range(start, end+1) for m in range(1,13)]
    buckets = {key: [] for key in required}
    previous = None
    for row in rows:
        day = date.fromisoformat(row['Date'])
        key = day.isoformat()[:7]
        if key not in buckets:
            continue
        price = float(row['Close'])
        if None in row or row['Series'] != 'EQ' or not math.isfinite(price) or price <= 0:
            raise ValueError(f'Invalid ETF close on {day}')
        if previous:
            last_day, last_price = previous
            if not 0 < (day-last_day).days <= 8 or abs(price/last_price-1) > 0.20:
                raise ValueError(f'ETF date gap, order or price move requires review on {day}')
        previous = (day,price)
        buckets[key].append(previous)
    closes = []
    for key, group in buckets.items():
        if len(group)<15 or group[-1][0].isoformat() != calendar.get(key):
            raise ValueError(f'Incomplete or unmatched ETF close for {key}')
        closes.append(group[-1][1])
    changes = [100*(b/a-1) for a,b in zip(closes,closes[1:])]
    if not math.isclose(math.prod(1+x/100 for x in changes), closes[-1]/closes[0], rel_tol=1e-12):
        raise ValueError('ETF compounding mismatch')
    return dict(start=start, end=end, returns=changes, closes=closes, sessions=sum(map(len,buckets.values())),
                first=calendar[required[0]], last=calendar[required[-1]])


def prepare(rows):
    calendar = {row['month']:row['date'] for row in rows}
    result = {}
    for symbol,(name,start,sha) in FUNDS.items():
        raw = snapshot(symbol,sha)
        series = align(raw,calendar,start)
        result[symbol] = dict(series, name=name, sha256=hashlib.sha256(raw).hexdigest(),
                              source=SOURCE+symbol.lower()+'.csv')
    return result
