import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from research import monthly, prices, vintages as v


class Vintages(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root=Path(temp.name)
        self.tables=dict(inputs=[('rates','hash')],observations=[('rates','2025-01-01','','value',5.0,None)],releases=[])

    def test_against_actual_inputs(self):
        z=v.build(self.root_from_inputs())
        self.assertEqual(z['fields'],71255)
        self.assertEqual(len(z['releases']),24)
        rows=z['releases']
        changed=[a['period'] for a,b in zip(rows[::2],rows[1::2]) if a['level']!=b['level']]
        self.assertEqual(changed,['2025-01','2025-07','2025-09'])

    def root_from_inputs(self):
        import shutil
        for name in [*v.refresh.PINS,prices.NAME,'cpi-vintages.csv']:
            shutil.copyfile(monthly.LOCAL/name,self.root/name)
        return self.root

    def test_repeated_build_preserves_files_and_detects_corruption(self):
        with self.assertRaises(sqlite3.OperationalError):
            v.materialize(self.root,self.tables,True)
        key=v.materialize(self.root,self.tables)
        path=self.root/'vintages'/key/'references.sqlite'
        original=path.stat().st_mtime_ns
        self.assertEqual(v.materialize(self.root,self.tables),key)
        self.assertEqual(original,path.stat().st_mtime_ns)
        with closing(sqlite3.connect(path)) as db:
            db.execute('UPDATE observations SET number_value=6')
            db.commit()
        with self.assertRaisesRegex(ValueError,'fingerprint'):
            v.materialize(self.root,self.tables)

    def test_revisions_preserve_prior_snapshots(self):
        old=v.materialize(self.root,self.tables)
        new=dict(self.tables,observations=[('rates','2025-01-01','','value',6.0,None)])
        current=v.materialize(self.root,new)
        self.assertNotEqual(old,current)
        a,b=[v.read(self.root/'vintages'/key/'references.sqlite') for key in (old,current)]
        self.assertEqual(v.differences(a,b)['observations'][0]['before'],(5,None))

    def test_wrong_base_dates_and_adjusted_figures(self):
        levels={x[0]:x[1] for x in prices.read(monthly.LOCAL)}
        raw=(monthly.LOCAL/'cpi-vintages.csv').read_bytes()
        for x,y in [(b'193.5',b'192.5'),(b'2025-02-12',b'2025-01-12'),(b'provisional',b'final'),(b'mospi.gov.in',b'example.com')]:
            with self.assertRaises(ValueError):
                v.parse_cpi(raw.replace(x,y,1),levels)
