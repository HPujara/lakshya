"""Inspect the local research snapshot without network access or automatic repairs."""
import csv
import hashlib
import json
import sqlite3
from contextlib import closing
from datetime import date, datetime
from pathlib import Path

if __package__:
    from . import gilt, gold, monthly, prices
else:
    import gilt, gold, monthly, prices

ANNUAL_SHA = '323fe6ebd0bcd9ed1288a56cc7ffe144e10e267690ad6d7a3d9b96aa1454da1d'
PRIOR_SOURCE = 'https://niftyindices.com/docs/default-source/indices/nifty-50/nifty-50-whitepaper_2025.pdf#page=12'
PRIOR = {2004: 13.04, 2005: 38.63}
PINS = {r[0]: r[-1] for r in monthly.ARCHIVES}
PINS.update({k: v[1] for k, v in gilt.ARCHIVES.items()})
PINS.update({prices.NAME: prices.HASH, 'equity.csv': ANNUAL_SHA, 'goldbees.csv': gold.SHA, 'gilt-checks.csv': gilt.SPOT_HASH})
CLEAN = {'monthly.csv', 'paired.csv', 'gilt-monthly.csv'}


def review_conflicts(issues):
    if [r['year'] for r in issues] != list(PRIOR):
        raise ValueError('Review changed annual conflicts')
    for r in issues:
        # Each paper uses a different printed precision.
        if not (abs(r['computed'] - PRIOR[r['year']]) <= .005001
                and abs(r['computed'] - r['reference']) > .050001):
            raise ValueError('Annual source comparison changed')
    return [dict(r, prior=PRIOR[r['year']]) for r in issues]


def coverage(root, name):
    if name == prices.NAME:
        levels = prices.read(root)
        return len(levels),levels[0][0],levels[-1][0]
    path = root / name
    if name.endswith('.json'):
        doc = json.loads(path.read_bytes())
        keys = list(doc['navs']) if name == 'gilt.json' else [row[0] for row in doc['series']]
    else:
        with path.open(encoding='utf-8-sig', newline='') as file:
            if name == 'gilt-checks.csv':
                keys = [datetime.strptime(row[7], '%d-%b-%Y').date().isoformat()
                        for row in csv.reader(file, delimiter=';')]
            else:
                rows = list(csv.DictReader(file))
                if name == 'equity.csv':
                    years = [int(r['year']) for r in rows]
                    if years != list(range(2003, 2026)):
                        raise ValueError('Annual coverage changed')
                    return len(years), str(min(years)), str(max(years))
                if name in ('archive1.csv', 'gilt-early.csv'):
                    key, fmt = ('Date', '%d %b %Y') if name=='archive1.csv' else ('date', '%d-%m-%Y')
                    keys = [datetime.strptime(row[key], fmt).date().isoformat() for row in rows]
                else:
                    keys = [row['Date' if name=='goldbees.csv' else 'date'] for row in rows]
    days = [date.fromisoformat(k) for k in keys]
    if not days or len(set(days)) != len(days):
        raise ValueError(f'Empty or duplicated observations in {name}')
    return len(days), min(days).isoformat(), max(days).isoformat()


def inventory(root, sources):
    records = []
    for name, stage, sha, size, origin, rights in sources:
        if name not in PINS and name not in CLEAN:
            raise ValueError('Unexpected file in research database')
        if stage != ('input' if name in PINS else 'clean') or not rights:
            raise ValueError(f'Invalid source metadata for {name}')
        if name in PINS and (not origin.startswith('https://') or PINS[name] != sha):
            raise ValueError(f'Unapproved input version for {name}')
        raw = (root/name).read_bytes()
        if len(raw) != size or hashlib.sha256(raw).hexdigest() != sha:
            raise ValueError(f'File changed since preparation: {name}')
        count, first, last = coverage(root, name)
        records.append(dict(name=name, stage=stage, sha256=sha, bytes=size,
                            rows=count, first=first, last=last, origin=origin, distribution=rights))
    expected = set(PINS) | CLEAN
    if len(records) != len(expected) or {f['name'] for f in records} != expected:
        raise ValueError('Incomplete or duplicate file inventory')
    return sorted(records, key=lambda f: f['name'])


def fingerprint(files):
    return hashlib.sha256(json.dumps(files, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def verify(root):
    dbfile = root/'research.sqlite'
    with closing(sqlite3.connect(dbfile.resolve().as_uri()+'?mode=ro', uri=True)) as db:
        if db.execute('PRAGMA integrity_check').fetchone()!=('ok',) or db.execute('PRAGMA foreign_key_check').fetchall():
            raise ValueError('SQLite integrity failure')
        files = inventory(root, db.execute('SELECT * FROM source_file'))
        rows = list(db.execute('SELECT period,close_date,sessions,equity_pct,equity_vol,gold_pct,gilt_pct,nav_date,nav_lag_days FROM market ORDER BY period'))
        if len(rows) != 240 or db.execute('SELECT COUNT(*) FROM training').fetchone()[0] != 228:
            raise ValueError('Missing market or feature rows')
        if __package__:
            from . import warehouse as w
        else:
            import warehouse as w
        def read(name):
            with (root/name).open(encoding='utf8',newline='') as f:
                return list(csv.DictReader(f))
        if rows != w.panel(read('monthly.csv'),read('paired.csv'),read('gilt-monthly.csv')):
            raise ValueError('Database differs from the checked market extracts')
        if list(db.execute('SELECT * FROM cpi_monthly ORDER BY period')) != prices.read(root):
            raise ValueError('Monthly CPI snapshot mismatch')
        releases = w.prices()
        if list(db.execute('SELECT * FROM cpi_release ORDER BY released')) != [
                (r['year'],r['released'],r['pct'],r['source']) for r in releases]:
            raise ValueError('CPI release mismatch')
        if list(db.execute('SELECT * FROM features ORDER BY forecast_month')) != list(w.features(rows,releases)):
            raise ValueError('Forecast features differ from the market panel')
    return files


if __name__ == '__main__':
    checked = verify(monthly.LOCAL)
    for f in checked:
        print(f"{f['name']:19} {f['stage']:6} {f['rows']:5}  {f['first']:10} to {f['last']:10}  {f['sha256'][:12]}")
    print('Verified local snapshot',fingerprint(checked))
