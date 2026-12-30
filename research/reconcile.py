"""Read-only comparison of verified local SQLite and Parquet data using DuckDB."""
from contextlib import closing
import json
import sqlite3

if __package__:
    from . import columnar, monthly
else:
    import columnar, monthly


# Only shared SQL constructs. No input names or filters come from command-line SQL.
QUERIES = {
    'annual_coverage': """
        SELECT substr(period,1,4) AS year_key, count(*), count(gold_pct), count(gilt_pct),
               sum(sessions), sum(CASE WHEN equity_pct < 0 THEN 1 ELSE 0 END),
               min(equity_pct), max(equity_pct), max(nav_lag_days)
        FROM market GROUP BY substr(period,1,4) ORDER BY year_key""",
    'aligned_prices': """
        SELECT m.period, m.close_date, c.combined_index, c.status, m.gold_pct, m.gilt_pct
        FROM market m JOIN cpi_monthly c ON c.period=m.period
        WHERE m.gold_pct IS NOT NULL AND m.gilt_pct IS NOT NULL ORDER BY m.period""",
    'forecast_join': """
        SELECT f.*, c.december_yoy_pct, m.equity_pct AS next_equity_pct, m.equity_vol AS next_vol
        FROM features f JOIN market m ON m.period=f.forecast_month
        LEFT JOIN cpi_release c ON f.cpi_released=c.released ORDER BY f.forecast_month""",
    'latest_release': """
        SELECT f.forecast_month, f.cpi_released, max(c.released) AS available
        FROM features f LEFT JOIN cpi_release c ON c.released <= f.through_date
        GROUP BY f.forecast_month, f.cpi_released ORDER BY f.forecast_month"""
}


def assert_equal(name, left, right):
    if len(left)!=len(right):
        raise ValueError(f'{name} row count mismatch')
    for i,(a,b) in enumerate(zip(left,right),1):
        if a!=b:
            raise ValueError(f'{name} differs at row {i}')


def compare(db, analytical, tables):
    report = {}
    for name, key in columnar.TABLES.items():
        sql = f'SELECT * FROM {name} ORDER BY {key}'
        expected = tables[name]['rows']
        assert_equal(name, expected, db.execute(sql).fetchall())
        result = analytical.execute(sql)
        cols = [f[0] for f in result.description]
        actual = result.fetchall()
        if cols != [c[0] for c in tables[name]['columns']]:
            raise ValueError(f'{name} column mismatch')
        assert_equal(name, expected, actual)
        report[name] = len(actual)
    for name, sql in QUERIES.items():
        expected = db.execute(sql).fetchall()
        actual = analytical.execute(sql).fetchall()
        assert_equal(name, expected, actual)
        if name=='forecast_join':
            assert_equal('rebuilt training', tables['training']['rows'],actual)
        if name=='latest_release' and any(selected!=available for _,selected,available in actual):
            raise ValueError('CPI observation is not the latest release available at forecast time')
        report[name] = len(actual)
    return report


def verify(root):
    try:
        import duckdb
    except ImportError as error:
        raise RuntimeError('Install DuckDB for the optional cross-engine comparison.') from error
    inventory,tables = columnar.read_tables(root)
    folder,meta = columnar.snapshot(root,check_only=True)
    if meta['inventory']!=inventory:
        raise ValueError('Inventory changed before comparison')
    uri = (root/'research.sqlite').resolve().as_uri()+'?mode=ro'
    with closing(sqlite3.connect(uri,uri=True)) as db, duckdb.connect(':memory:',config={
            'autoinstall_known_extensions':'false','autoload_known_extensions':'false'}) as analytical:
        db.execute('BEGIN')
        for name in columnar.TABLES:
            analytical.read_parquet(str(folder/(name+'.parquet'))).create_view(name)
        counts = compare(db,analytical,tables)
    if columnar.read_tables(root)!=(inventory,tables):
        raise ValueError('Research inputs changed during comparison')
    columnar.check(folder,inventory,tables,meta['version'])
    return dict(duckdb=duckdb.__version__,sqlite=sqlite3.sqlite_version,pyarrow=meta['pyarrow'],
                snapshot=meta['version'],inventory=inventory,rows=counts)


if __name__=='__main__':
    print(json.dumps(verify(monthly.LOCAL),indent=2))
