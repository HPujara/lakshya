import json
from pathlib import Path
import tempfile
import unittest

from research import monthly,refresh as r


class ReferenceAudit(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder=Path(tmp.name)

    def test_catalog_separates_cutoff_from_raw_coverage(self):
        z=r.catalog(monthly.LOCAL)
        entries={f['name']:f for f in z['files']}
        self.assertEqual(len(entries),23)
        self.assertEqual(sum(f['rows'] for f in z['files']),42446)
        self.assertEqual(sum(f['after'] for f in z['files']),3645)
        self.assertEqual(entries['bond-dashboard.csv']['rows'],155)
        self.assertEqual(entries['nav-spot.csv']['rows'],96)
        self.assertEqual(entries['index-annual.csv']['first'],'2006-12-31')
        self.assertEqual(entries['index-monthly.csv']['last'],z['cutoff'])

    def test_revisions_additions_and_removals_do_not_update_pins(self):
        name='repo-changes.csv'
        source=monthly.LOCAL/name
        original=source.read_bytes()
        path=self.folder/name
        path.write_bytes(original)
        self.assertFalse(r.compare(monthly.LOCAL,self.folder)['review'])
        path.write_bytes(original.replace(b'6.25',b'6.24',1).replace(b'2025-06-06,5.50\n',b'')+b'2026-01-01,5.00\n')
        before=path.read_bytes()
        diff=r.compare(monthly.LOCAL,self.folder)
        self.assertTrue(diff['review'])
        item=diff['files'][0]
        self.assertEqual([item[k] for k in ('added','revised','removed','throughCutoff')],[1,1,1,2])
        self.assertEqual(item['changes'][0]['fields'],['repo_pct'])
        self.assertEqual(source.read_bytes(),original)
        self.assertEqual(path.read_bytes(),before)

    def test_other_byte_changes_are_still_reviewed(self):
        name='index-monthly.csv'
        (self.folder/name).write_bytes((monthly.LOCAL/name).read_bytes().replace(b'\n',b'\r\n'))
        report=r.compare(monthly.LOCAL,self.folder)
        self.assertTrue(report['review'])
        self.assertEqual(report['files'][0]['status'],'other file changes')
        self.assertFalse(report['files'][0]['changes'])

    def test_nav_and_index_identity(self):
        name='nav-140084.json'
        nav=json.loads((monthly.LOCAL/name).read_bytes())
        nav['info']['schemeCode']='140085'
        with self.assertRaises(ValueError):
            r.parse(name,json.dumps(nav).encode())
        with self.assertRaises(ValueError):
            r.parse(name,b'{"navs":{},"navs":{}}')
        for name in ['bond-dashboard.csv','index-monthly.csv','nav-spot.csv','hdfcgold.csv']:
            raw=(monthly.LOCAL/name).read_bytes()
            with self.subTest(file=name),self.assertRaises(ValueError):
                r.parse(name,raw+b'\n'.join([b'',raw.splitlines()[-1]]))

    def test_malformed_candidates_and_unpinned_base(self):
        with self.assertRaises(ValueError):
            r.compare(monthly.LOCAL,self.folder)
        with self.assertRaises(ValueError):
            r.compare(monthly.LOCAL,monthly.LOCAL)
        (self.folder/'unrelated.txt').write_bytes(b'')
        with self.assertRaises(ValueError):
            r.compare(monthly.LOCAL,self.folder)
        name='repo-changes.csv'
        (self.folder/name).write_bytes(b'announcement,repo_pct\n2026-01-01,5.0\n')
        with self.assertRaises(ValueError):
            r.checked(self.folder,name)
        for row in ['2025-01-01,nan','2025-02-30,4','2025-01-01,1,2']:
            with self.assertRaises(ValueError):
                r.parse(name,('announcement,repo_pct\n'+row).encode())
