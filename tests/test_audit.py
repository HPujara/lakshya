import shutil
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from research import audit, monthly, prepare, warehouse


class SnapshotTests(unittest.TestCase):
    def setUp(self):
        self.root = monthly.LOCAL
        self.files = list(warehouse.source_files(prepare.URL))

    def copy_snapshot(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        for name in [f[0] for f in self.files]+['research.sqlite']:
            shutil.copyfile(self.root/name,root/name)
        return root

    def test_prior_edition_has_different_precision(self):
        rows = [dict(year=2004,reference=12.5,computed=100*(2418.88/2139.93-1)),
                dict(year=2005,reference=39.3,computed=100*(3353.37/2418.88-1))]
        self.assertEqual([r['prior'] for r in audit.review_conflicts(rows)],[13.04,38.63])
        self.assertNotIn('prior',rows[0])
        for changed in [rows[:1],[dict(rows[0],computed=13.03),rows[1]],
                        [rows[0],dict(rows[1],reference=38.6)]]:
            with self.assertRaises(ValueError):
                audit.review_conflicts(changed)

    def test_inventory(self):
        checked = audit.verify(self.root)
        self.assertEqual(checked, audit.inventory(self.root,reversed(self.files)))
        self.assertEqual(len(checked),12)
        gold = next(f for f in checked if f['name']=='goldbees.csv')
        self.assertEqual((gold['rows'],gold['first'],gold['last']),(4902,'2007-03-19','2026-12-24'))
        self.assertEqual(len(audit.fingerprint(checked)),64)
        self.assertNotEqual(audit.fingerprint(checked),audit.fingerprint(checked[:-1]))

    def test_unapproved_metadata(self):
        name,stage,sha,n,origin,rights=self.files[0]
        for row in [('other',stage,sha,n,origin,rights),(name,'clean',sha,n,origin,rights),
                    (name,stage,sha,n,origin,''),(name,stage,'0'*64,n,origin,rights)]:
            with self.assertRaises(ValueError):
                audit.inventory(self.root,[row])
        with self.assertRaises(ValueError):
            audit.inventory(self.root,[])

    def test_changed_file(self):
        root=self.copy_snapshot()
        with (root/'paired.csv').open('ab') as f:
            f.write(b' ')
        with self.assertRaisesRegex(ValueError,'paired.csv'):
            audit.verify(root)

    def test_changed_database(self):
        root=self.copy_snapshot()
        for table,field,error in [('features','equity_3m_pct','Forecast features'),
                                  ('market','gold_pct','market extracts'),
                                  ('cpi_monthly','combined_index','Monthly CPI'),
                                  ('cpi_release','december_yoy_pct','CPI release')]:
            shutil.copyfile(self.root/'research.sqlite',root/'research.sqlite')
            with closing(sqlite3.connect(root/'research.sqlite')) as db:
                db.execute(f'UPDATE {table} SET {field}={field}+1')
                db.commit()
                with self.assertRaisesRegex(ValueError,error):
                    audit.verify(root)
