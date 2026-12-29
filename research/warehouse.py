"""Reconcile the cleaned extracts before publishing the offline market panel."""
import csv
import hashlib
import json
import math
import os
import sqlite3
import tempfile
from datetime import date
from pathlib import Path
from contextlib import closing

if __package__:
    from . import gold, gilt, monthly, audit, prices as cpi
else:
    import gold, gilt, monthly, audit, prices as cpi

LOCAL = monthly.LOCAL
ROOT = LOCAL.parents[1]
SCHEMA = """
CREATE TABLE source_file (
 name TEXT PRIMARY KEY, stage TEXT NOT NULL, sha256 TEXT NOT NULL, bytes INTEGER NOT NULL,
 origin TEXT NOT NULL, distribution TEXT NOT NULL
);
CREATE TABLE market (
 period TEXT PRIMARY KEY, close_date TEXT NOT NULL UNIQUE, sessions INTEGER NOT NULL CHECK(sessions>=15),
 equity_pct REAL NOT NULL CHECK(equity_pct>-100), equity_vol REAL NOT NULL CHECK(equity_vol>=0),
 gold_pct REAL CHECK(gold_pct>-100), gilt_pct REAL CHECK(gilt_pct>-100),
 nav_date TEXT, nav_lag_days INTEGER CHECK(nav_lag_days BETWEEN 0 AND 3),
 CHECK(nav_date<=close_date)
);
CREATE TABLE cpi_release (
 reference_year INTEGER PRIMARY KEY, released TEXT NOT NULL UNIQUE,
 december_yoy_pct REAL NOT NULL, source TEXT NOT NULL
);
CREATE TABLE cpi_monthly (
 period TEXT PRIMARY KEY, combined_index REAL NOT NULL CHECK(combined_index>0),
 yoy_pct REAL, status TEXT NOT NULL, vintage TEXT NOT NULL
);
CREATE TABLE features (
 forecast_month TEXT PRIMARY KEY REFERENCES market(period), through_date TEXT NOT NULL REFERENCES market(close_date),
 equity_1m_pct REAL NOT NULL, equity_3m_pct REAL NOT NULL, equity_12m_pct REAL NOT NULL,
 gold_12m_pct REAL, gilt_12m_pct REAL, cpi_released TEXT REFERENCES cpi_release(released),
 CHECK(substr(through_date,1,7)<forecast_month), CHECK(cpi_released<=through_date)
);
CREATE VIEW training AS
 SELECT f.*, c.december_yoy_pct, m.equity_pct AS next_equity_pct, m.equity_vol AS next_vol
 FROM features f JOIN market m ON f.forecast_month=m.period
 LEFT JOIN cpi_release c ON c.released=f.cpi_released;
"""


def prices():
    # The browser and research pipeline share the same ten first-release observations.
    text = (ROOT/'app/costs.js').read_text(encoding='utf8')
    rows, _ = json.JSONDecoder().raw_decode(text.split('const cpi=', 1)[1])
    if [r['year'] for r in rows] != list(range(2016, 2026)):
        raise ValueError('Unexpected December inflation coverage')
    for r in rows:
        d = date.fromisoformat(r['released'])
        if (d.year != r['year']+1 or d.month != 1 or not math.isfinite(r['pct'])
                or not r['source'].startswith('https://')):
            raise ValueError('Invalid CPI release')
    return rows


def source_files(annual_url):
    inputs = {name: f'https://raw.githubusercontent.com/{repo}/{rev}/{path}'
              for name, repo, rev, path, _ in monthly.ARCHIVES}
    inputs.update({name: gilt.PREFIX+details[0] for name, details in gilt.ARCHIVES.items()})
    inputs.update({cpi.NAME: cpi.SOURCE, 'equity.csv': annual_url, 'goldbees.csv': gold.SOURCE,
                   'gilt-checks.csv': gilt.PREFIX+gilt.EXTRACTS})
    for name in [*inputs, 'monthly.csv', 'paired.csv', 'gilt-monthly.csv']:
        raw = (LOCAL/name).read_bytes()
        yield (name, 'input' if name in inputs else 'clean', hashlib.sha256(raw).hexdigest(),
               len(raw), inputs.get(name, 'Local derivation'), 'Local use only, redistribution unresolved')


def read_csv(name):
    with (LOCAL/name).open(encoding='utf8', newline='') as f:
        return list(csv.DictReader(f))


def panel(equities, pairs, bonds):
    if (len(equities), len(pairs), len(bonds)) != (240, 216, 217):
        raise ValueError('Market extracts have missing or extra months')
    if bonds[0]['date'] != equities[23]['date'] or bonds[0]['gilt_pct']:
        raise ValueError('Missing December 2007 NAV anchor')
    records = []
    for i, x in enumerate(equities):
        period = f'{2006+i//12}-{1+i%12:02d}'
        close = date.fromisoformat(x['date'])
        eq, vol = float(x['total_return_pct']), float(x['vol'])
        if (x['month'] != period or close.isoformat()[:7] != period or not math.isfinite(eq)
                or eq <= -100 or not math.isfinite(vol) or vol < 0 or not 15 <= int(x['sessions']) <= 31):
            raise ValueError(f'Invalid equity month {period}')
        precious = bond = observed = lag = None
        if i >= 23:
            b = bonds[i-23]
            observed = b['observed']
            lag = (close-date.fromisoformat(observed)).days
            nav = float(b['nav'])
            if (b['date'] != x['date'] or not 0 <= lag <= 3 or lag != int(b['lag'])
                    or observed[:7] != period or not math.isfinite(nav) or nav <= 0):
                raise ValueError(f'Invalid NAV date or level {period}')
            if i >= 24:
                pair = pairs[i-24]
                precious, bond = float(pair['gold']), float(b['gilt_pct'])
                if (pair['date'] != x['date'] or float(pair['equity']) != eq
                        or not all(math.isfinite(v) and v > -100 for v in (precious, bond))
                        or abs(bond-100*(nav/previous-1)) > 1e-9):
                    raise ValueError(f'Unreconciled pair {period}')
            previous = nav
        records.append((period, x['date'], int(x['sessions']), eq, vol, precious, bond, observed, lag))
    return records


def features(rows, releases):
    for i in range(12, len(rows)):
        as_of = rows[i-1][1]
        known = max((r['released'] for r in releases if r['released'] <= as_of), default=None)

        def trailing(col, months):
            values = [row[col] for row in rows[i-months:i]]
            if None in values:
                return None
            return 100*(math.prod(1+x/100 for x in values)-1)
        yield (rows[i][0], as_of, trailing(3, 1), trailing(3, 3), trailing(3, 12),
               trailing(5, 12), trailing(6, 12), known)


def write_database(path, rows, releases, sources, monthly_prices):
    with closing(sqlite3.connect(path)) as db:
        db.execute('PRAGMA foreign_keys=ON')
        db.executescript(SCHEMA)
        with db:
            db.executemany('INSERT INTO source_file VALUES (?,?,?,?,?,?)', sources)
            db.executemany('INSERT INTO cpi_release VALUES (?,?,?,?)',
                           [(r['year'], r['released'], r['pct'], r['source']) for r in releases])
            db.executemany('INSERT INTO cpi_monthly VALUES (?,?,?,?,?)', monthly_prices)
            db.executemany('INSERT INTO market VALUES (?,?,?,?,?,?,?,?,?)', rows)
            db.executemany('INSERT INTO features VALUES (?,?,?,?,?,?,?,?)', features(rows, releases))
        if db.execute('PRAGMA integrity_check').fetchone() != ('ok',) or db.execute('PRAGMA foreign_key_check').fetchall():
            raise ValueError('Research database integrity check failed')
        n = db.execute('SELECT COUNT(*) FROM training').fetchone()[0]
        if n != len(rows)-12:
            raise ValueError('Lost forecast rows')
        return n


def build(data):
    rows = panel(read_csv('monthly.csv'), read_csv('paired.csv'), read_csv('gilt-monthly.csv'))
    for column, years in [(3, data['monthly']), (5, data['gold']['months']), (6, data['gilt']['months'])]:
        if [r[column] for r in rows if r[column] is not None] != [v for year in years for v in year]:
            raise ValueError('Monthly database and app disagree')
    sources = list(source_files(data['source']))
    files = audit.inventory(LOCAL, sources)
    releases = prices()
    levels = cpi.read(LOCAL)
    data['priceIndex'] = cpi.bundle(levels)
    fd, tmp = tempfile.mkstemp(dir=LOCAL, suffix='.sqlite')
    os.close(fd)
    try:
        count = write_database(tmp, rows, releases, sources, levels)
        os.replace(tmp, LOCAL/'research.sqlite')
    finally:
        Path(tmp).unlink(missing_ok=True)
    print('Checked offline panel:', len(rows), 'months and', count, 'lagged feature rows')
    return dict(first=rows[0][0], last=rows[-1][0], months=len(rows), features=count,
                paired=sum(r[5] is not None and r[6] is not None for r in rows),
                releases=len(releases), files=files, fingerprint=audit.fingerprint(files))