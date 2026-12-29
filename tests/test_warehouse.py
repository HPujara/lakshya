import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from research import warehouse as w


class WarehouseTests(unittest.TestCase):
    def setUp(self):
        self.raw = [w.read_csv(f) for f in ['monthly.csv', 'paired.csv', 'gilt-monthly.csv']]
        self.rows = w.panel(*self.raw)
        self.releases = w.prices()

    def test_publication_boundary(self):
        features = {r[0]: r for r in w.features(self.rows, self.releases)}
        self.assertIsNone(features['2017-01'][-1])
        self.assertEqual(features['2017-02'][-1], '2017-01-12')
        self.assertEqual(features['2025-12'][-1], '2025-01-13')
        self.assertIsNone(features['2008-12'][5])
        self.assertIsNotNone(features['2009-01'][5])

    def test_future_month_has_no_effect(self):
        modified = list(self.rows)
        index = 120
        modified[index] = (*modified[index][:3], -50, *modified[index][4:])
        a = list(w.features(self.rows, self.releases))
        b = list(w.features(modified, self.releases))
        self.assertEqual(a[:index-11], b[:index-11])
        self.assertNotEqual(a[index-11], b[index-11])
        self.assertEqual(a[index+1:], b[index+1:])

    def test_bad_market_inputs(self):
        for col, i, key, value in [(0, 3, 'month', '2006-03'), (0, 30, 'vol', 'inf'),
                                    (1, 2, 'gold', 'nan'), (1, 2, 'equity', '0'),
                                    (2, 1, 'observed', '2008-02-01'), (2, 3, 'gilt_pct', '0')]:
            row = self.raw[col][i]
            before = row[key]
            row[key] = value
            with self.assertRaises(ValueError):
                w.panel(*self.raw)
            row[key] = before
        self.raw[0].pop()
        with self.assertRaises(ValueError):
            w.panel(*self.raw)

    def test_join_and_feature_dates(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/'check.sqlite'
            self.assertEqual(w.write_database(path, self.rows, self.releases, w.source_files('local'), w.cpi.read(w.LOCAL)), 228)
            with closing(sqlite3.connect(path)) as db:
                self.assertEqual(db.execute('SELECT COUNT(*), COUNT(gilt_pct), COUNT(gold_pct) FROM market').fetchone(),
                                 (240, 216, 216))
                self.assertEqual(db.execute('SELECT COUNT(*) FROM training WHERE cpi_released>through_date').fetchone()[0], 0)
                self.assertEqual(db.execute('SELECT COUNT(*) FROM source_file').fetchone()[0], 12)
                self.assertEqual(db.execute('SELECT next_equity_pct FROM training ORDER BY forecast_month LIMIT 1').fetchone()[0],
                                 self.rows[12][3])