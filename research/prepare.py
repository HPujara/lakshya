"""Prepare the local annual series and retrospective checks. Python 3.11+, standard library."""
import csv
import hashlib
import io
import json
import math
import statistics
if __package__:
    from . import monthly, volatility, gold, gilt, warehouse, audit, etfs, references, benchmarks, refresh, vintages, pensions, premium, unit_history
else:
    import monthly, volatility, gold, gilt, warehouse, audit, etfs, references, benchmarks, refresh, vintages, pensions, premium, unit_history
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data/local/equity.csv'
URL = 'https://www.niftyindices.com/docs/default-source/indices/nifty-50/nifty-50-whitepaper_2026.pdf#page=15'


def parse(raw):
    rows = csv.DictReader(io.StringIO(raw.decode('utf-8-sig')))
    if rows.fieldnames != ['year', 'total_return_pct']:
        raise ValueError('Expected year,total_return_pct')
    values = {}
    for row in rows:
        year = int(row['year'])
        value = float(row['total_return_pct'])
        if None in row or year in values or not math.isfinite(value) or not -100 < value < 300:
            raise ValueError(f'Invalid or duplicate year {year}')
        values[year] = value
    if list(values) != list(range(2003, 2026)):
        raise ValueError('The pinned snapshot requires consecutive years from 2003 through 2025')
    return values


def quantile(values, q):
    x = sorted(values)
    i = (len(x) - 1) * q
    f = i - int(i)
    return x[math.floor(i)] * (1 - f) + x[math.ceil(i)] * f


def score(sample, realised):
    # Empirical CRPS in percentage points and Brier score for a negative year.
    n = len(sample)
    crps = sum(abs(x - realised) for x in sample) / n
    crps -= sum(abs(x-y) for x in sample for y in sample) / (2*n*n)
    p_loss = sum(x < 0 for x in sample) / n
    low, high = quantile(sample, .1), quantile(sample, .9)
    return dict(low=low, high=high, covered=int(low <= realised <= high),
                crps=crps, brier=(p_loss - (realised < 0))**2, loss_probability=p_loss)


def backtest(values):
    # Retrospective diagnostics only. Reserve 2023-25 from this exercise.
    records = []
    for year in range(2016, 2023):
        history = [v for k, v in values.items() if k < year]
        for model, sample in [('Expanding history', history), ('Trailing 10 years', history[-10:]),
                              ('Zero return', [0])]:
            records.append(dict(year=year, model=model, actual=values[year],
                                **score(sample, values[year])))
    return records


def main():
    raw = SOURCE.read_bytes()
    values = parse(raw)
    monthly.check(raw,audit.ANNUAL_SHA)
    rows,issues,matched=monthly.prepare(values)
    monthly_series=[[row['total_return_pct'] for row in rows[j:j+12]] for j in range(0,len(rows),12)]
    values={2006+i:100*(math.prod(1+r/100 for r in year)-1) for i,year in enumerate(monthly_series)}
    scores,forecasts=volatility.report(rows)
    print('One-month volatility MAE', {s['model']: s['mae'] for s in scores})
    records = backtest(values)
    summary = []
    for name in dict.fromkeys(row['model'] for row in records):
        subset = [r for r in records if r['model'] == name]
        summary.append(dict(model=name, n=len(subset),
                            **{k: statistics.mean(r[k] for r in subset)
                               for k in ['covered','crps','brier']}))
    data = dict(start=min(values), returns=list(values.values()), source=URL,
                monthly=monthly_series,gold=gold.paired(rows),gilt=gilt.prepare(rows),matched=matched,conflicts=audit.review_conflicts(issues),priorSource=audit.PRIOR_SOURCE,volatility=scores,forecasts=forecasts,
                sha256=hashlib.sha256((monthly.LOCAL/'monthly.csv').read_bytes()).hexdigest(),
                summary=summary, folds=records)
    data['etfs'] = etfs.prepare(rows)
    data['references'] = references.prepare(rows,data['etfs'])
    data['benchmarks'] = benchmarks.prepare(rows,data)
    for fund in data['etfs'].values():
        del fund['closes']
    data['vintages'] = vintages.build(monthly.LOCAL)
    data['pensions'] = pensions.build(monthly.LOCAL)
    data['units'] = unit_history.build(monthly.LOCAL,data['pensions'])
    data['holdout'] = premium.build(data['references']['funds'])
    catalogue = refresh.catalog(monthly.LOCAL)
    data['audit'] = warehouse.build(data)
    data['audit']['marketFiles'] = catalogue
    (ROOT/'data/series.js').write_text('globalThis.LAKSHYA_DATA = '+json.dumps(data, indent=2)+';\n',
                                       encoding='utf-8')
    with (ROOT/'data/local/validation.csv').open('w', newline='', encoding='utf-8') as out:
        writer = csv.DictWriter(out, fieldnames=records[0])
        writer.writeheader()
        writer.writerows(records)
    print('Prepared', len(values), 'annual returns and', len(records), 'checks.')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
