"""Read the local research database without opening a write connection."""
import argparse
import csv
import sqlite3
import sys
from contextlib import closing
from pathlib import Path

DB = Path(__file__).resolve().parents[1]/'data/local/research.sqlite'
VIEWS = {'cpi_monthly': 'period', 'market': 'period', 'training': 'forecast_month', 'cpi_release': 'released', 'source_file': 'name'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('table', choices=VIEWS)
    parser.add_argument('--from', dest='start', default='')
    parser.add_argument('--until', default='9999-12-31')
    args = parser.parse_args()
    col = VIEWS[args.table]
    with closing(sqlite3.connect(DB.as_uri()+'?mode=ro', uri=True)) as db:
        sql = f'SELECT * FROM {args.table}'
        params = ()
        if col != 'name':
            sql += f' WHERE {col} BETWEEN ? AND ?'
            params = (args.start, args.until)
        rows = db.execute(sql+f' ORDER BY {col}', params)
        writer = csv.writer(sys.stdout, lineterminator='\n')
        writer.writerow([col[0] for col in rows.description])
        writer.writerows(rows)


if __name__ == '__main__':
    main()