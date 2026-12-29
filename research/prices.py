"""Retrospective monthly price levels, isolated from the point-in-time forecast inputs."""
import csv
import hashlib
import io
import math

NAME = 'cpi-monthly.csv'
HASH = '2f57ccbc5f5d273b1d8b6c2f349b052e12568237fd2d7084b37909cb5f91df8f'
SOURCE = 'https://www.mospi.gov.in/uploads/documents/CPI/Press/PR%20December%202025.pdf#page=10'
NOTE = 'https://www.mospi.gov.in/sites/default/files/press_release/CPI%20Technical%20Note%20on%20Imputation.pdf'
VINTAGE = '2026-01-12'
IMPUTED = {'2020-04', '2020-05'}


def parse(raw):
    reader = csv.DictReader(io.StringIO(raw.decode('utf8')))
    if reader.fieldnames != ['period', 'index', 'yoy_pct']:
        raise ValueError('Expected monthly all-India combined CPI levels and annual changes')
    levels = []
    for i, r in enumerate(reader):
        key = f'{2013+i//12}-{1+i%12:02}'
        if key != r['period'] or None in r or not all(isinstance(x,str) for x in r.values()):
            raise ValueError(f'Expected complete CPI row for {key}')
        level = float(r['index'])
        if not (math.isfinite(level) and level > 0):
            raise ValueError(f'Invalid index at {key}')
        flag = 'imputed' if key in IMPUTED else 'provisional' if key == '2025-12' else 'published'
        rate = None if r['yoy_pct']=='' else float(r['yoy_pct'])
        if i < 12 or key in IMPUTED:
            if rate is not None:
                raise ValueError(f'Unexpected reported inflation for {key}')
        elif rate is None or not math.isfinite(rate) or abs(100*(level/levels[i-12][1]-1)-rate)>.005001:
            raise ValueError(f'Inflation and index levels disagree at {key}')
        levels.append((key, level, rate, flag, VINTAGE))
    if len(levels)!=156:
        raise ValueError('CPI history must run January 2013 through December 2025')
    return levels


def read(root):
    raw = (root/NAME).read_bytes()
    if hashlib.sha256(raw).hexdigest()!=HASH:
        raise ValueError('Unexpected monthly CPI file fingerprint')
    return parse(raw)


def bundle(records):
    return dict(source=SOURCE,note=NOTE,vintage=VINTAGE,hash=HASH,
                levels={r[0]:r[1] for r in records},
                flags={r[0]:r[3] for r in records if r[3]!='published'})
