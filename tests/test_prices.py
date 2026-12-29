import sqlite3
import unittest
from contextlib import closing
from research import prices, monthly, warehouse


class PricesTests(unittest.TestCase):
    def test_annual_identity_and_missing_rates(self):
        rows=prices.read(monthly.LOCAL)
        self.assertEqual(len(rows),156)
        self.assertEqual(rows[0][:2],('2013-01',104.6))
        self.assertEqual(rows[-1],('2025-12',198.0,1.33,'provisional','2026-01-12'))
        self.assertEqual(sum(v[2] is not None for v in rows),142)
        self.assertEqual([r[0] for r in rows if r[3]=='imputed'],['2020-04','2020-05'])
        self.assertEqual([r[0] for r in rows[12:] if r[2] is None],['2020-04','2020-05'])
        for i,r in enumerate(rows):
            if r[2] is not None:
                self.assertAlmostEqual(100*(r[1]-rows[i-12][1])/rows[i-12][1],r[2],delta=.005001)

    def test_guard_against_bad_dates_levels_or_substitution(self):
        raw=(monthly.LOCAL/prices.NAME).read_bytes()
        for before,after in [(b'2013-02',b'2013-01'),(b'104.6',b'nan'),(b'198.0',b'198.1'),
                            (b'198.0,1.33',b'198.0,'),(b'151.4,\n',b'151.4,7.22\n')]:
            self.assertIn(before,raw)
            with self.assertRaises(ValueError):
                prices.parse(raw.replace(before,after))
        with self.assertRaises(ValueError):
            prices.parse(raw[:-20])

    def test_later_vintage_never_replaces_earlier_release(self):
        with closing(sqlite3.connect((monthly.LOCAL/'research.sqlite').as_uri()+'?mode=ro',uri=True)) as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM cpi_monthly').fetchone()[0],156)
            self.assertEqual(db.execute("SELECT yoy_pct FROM cpi_monthly WHERE period='2018-12'").fetchone()[0],2.11)
            self.assertEqual(db.execute("SELECT december_yoy_pct FROM training WHERE forecast_month='2019-02'").fetchone()[0],2.19)
            self.assertNotIn('cpi_monthly',db.execute("SELECT sql FROM sqlite_master WHERE name='training'").fetchone()[0])
