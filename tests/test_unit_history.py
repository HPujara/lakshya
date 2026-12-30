from pathlib import Path
import sqlite3
import tempfile
import unittest
from contextlib import closing
from research import unit_history as h


class UnitTests(unittest.TestCase):
    def test_separate_anniversary(self):
        raw=b'code,date,nav\nSM001003,2024-08-29,101\nSM001003,2024-08-30,102\n'
        series,anchors=h.parse(raw)
        self.assertEqual(series['SM001003'],[['2024-08-30',102]])
        self.assertEqual(anchors['SM001003'],101)
        for day in ['2024-08-29','2024-08-31','2024-10-31','2024-09-03']:
            with self.assertRaises(ValueError):
                h.parse(raw+f'SM001003,{day},101\n'.encode())

    def test_invalid_nav_or_identity(self):
        for record in ['X,2024-12-31,20','120716,2024-12-31,nan','120716,2024-12-31,0',
                       '120716,2026-04-30,20','120716,2024-12-31,1,2']:
            with self.assertRaises(ValueError):
                h.parse(('code,date,nav\n'+record).encode())

    def test_archive_versions_and_readback(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            a=[dict(code='A',points=[['2020-01-31',100.]])]
            one=h.save(root,a)
            self.assertEqual(one,h.save(root,a))
            a[0]['points'][0][1]=101.
            two=h.save(root,a)
            self.assertNotEqual(one,two)
            with closing(sqlite3.connect(root/'units'/two/'observations.sqlite')) as db, db:
                db.execute('UPDATE observations SET nav=99')
            with self.assertRaisesRegex(ValueError,'mismatch'):
                h.save(root,a)

    def test_overlaps_and_flagged_disclosures(self):
        from research import monthly,pensions
        root=monthly.LOCAL
        if not (root/'unit-history.csv').exists():
            self.skipTest('Needs the permitted local history')
        r=h.build(root,pensions.build(root))
        self.assertEqual(len(r['items']),43)
        self.assertEqual(sum(len(i['points']) for i in r['items']),4441)
        self.assertEqual(sum(day==29 for _,day in r['report']['august']),6)
        self.assertEqual(len(r['report']['gaps']),25)
        self.assertEqual(set(gap[1] for gap in r['report']['gaps']),{'C'})
        self.assertEqual(sum(i['closed'] for i in r['items']),3)
