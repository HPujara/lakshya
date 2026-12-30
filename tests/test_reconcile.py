from contextlib import closing
import importlib.util
import sqlite3
import tempfile
import unittest
from pathlib import Path
import shutil

from research import audit, columnar, monthly, reconcile


@unittest.skipUnless(importlib.util.find_spec('duckdb') and importlib.util.find_spec('pyarrow'),
                     'Optional DuckDB and PyArrow required')
class CrossEngine(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        for name in set(audit.PINS) | audit.CLEAN | {'research.sqlite'}:
            shutil.copyfile(monthly.LOCAL/name,self.root/name)

    def test_real_duckdb_parquet_against_sqlite(self):
        with self.assertRaisesRegex(ValueError,'Missing'):
            reconcile.verify(self.root)
        self.assertFalse((self.root/'parquet').exists())
        folder,meta = columnar.snapshot(self.root)
        before = {p.name:p.stat().st_mtime_ns for p in folder.iterdir()}
        result = reconcile.verify(self.root)
        self.assertEqual(result['snapshot'],meta['version'])
        self.assertEqual(result['rows'],dict(source_file=12,cpi_release=10,cpi_monthly=156,
            market=240,features=228,training=228,annual_coverage=20,aligned_prices=156,
            forecast_join=228,latest_release=228))
        self.assertEqual(before,{p.name:p.stat().st_mtime_ns for p in folder.iterdir()})

    def test_same_row_count_with_wrong_labels_fails(self):
        import duckdb
        folder,_ = columnar.snapshot(self.root)
        _,tables = columnar.read_tables(self.root)
        with closing(sqlite3.connect(self.root/'research.sqlite')) as db, duckdb.connect(':memory:') as analytical:
            for name in columnar.TABLES:
                data=analytical.read_parquet(str(folder/(name+'.parquet')))
                if name=='training':
                    data=data.project('* REPLACE (next_equity_pct+1 AS next_equity_pct)')
                data.create_view(name)
            with self.assertRaisesRegex(ValueError,'training differs at row 1'):
                reconcile.compare(db,analytical,tables)
