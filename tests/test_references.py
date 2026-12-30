import csv
import math
import unittest

from research import etfs, monthly, references as ref


class References(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with (monthly.LOCAL/'monthly.csv').open() as source:
            cls.rows = list(csv.DictReader(source))
        cls.funds = etfs.prepare(cls.rows)
        cls.days = [r['date'] for r in cls.rows]
        cls.index = (monthly.LOCAL/'index-annual.csv').read_bytes()
        cls.spots = ref.spot_file()
        cls.refs = ref.parse_checks(cls.spots)

    def test_identity_and_precise_matches(self):
        z = ref.prepare(self.rows, self.funds)
        self.assertEqual(sum(map(len,self.refs.values())),96)
        total = 0
        for key,series in z['funds'].items():
            points = series['observations']
            total += len(points)
            self.assertTrue(max(points,key=lambda r:abs(r['premium']))['checked'])
            self.assertEqual(points[-1]['date'],'2025-12-31')
            self.assertEqual(len(points),1+12*(2026-series['start']))
            for point in points:
                if point['checked']:
                    self.assertEqual(self.refs[series['code']][point['date']],point['reported'])
                self.assertAlmostEqual(point['premium'],100*(point['close']-point['nav'])/point['nav'])
            changes = [b['close']/a['close']-1 for a,b in zip(points,points[1:])]
            for x,y in zip(changes,self.funds[key]['returns'][-len(changes):],strict=True):
                self.assertAlmostEqual(100*x,y)
        self.assertEqual(total,547)

    def test_complete_indices_and_monthly_equity_reconciliation(self):
        index = ref.annual(self.index,self.rows)
        self.assertEqual(len(index['returns']),6)
        self.assertTrue(all(len(a)==20 for a in index['returns'].values()))
        for bad in (self.index.replace(b'2008,',b'2009,',1),self.index.replace(b'41.90',b'41.95',1),
                    self.index.replace(b'30.03',b'nan',1)):
            with self.assertRaises(ValueError):
                ref.annual(bad,self.rows)
        with self.assertRaises(ValueError):
            ref.annual(self.index,self.rows[1:])

    def test_both_report_layouts_and_identity(self):
        for d in ['2025-06-30','2025-09-30']:
            self.assertIn(d,self.refs['140085'])
        for raw in (self.spots.replace(b'INF204KB14I2',b'INF204KB15I9',1),
                    self.spots+self.spots,self.spots.split(b'\n',1)[1]):
            with self.assertRaises(ValueError):
                ref.parse_checks(raw)

    def read(self,key):
        code,_,_,sha = ref.FUNDS[key]
        return ref.get_nav(code,sha)

    def result(self,key,raw):
        return ref.align(key,self.funds[key],raw,self.days,self.refs[ref.FUNDS[key][0]])

    def test_historic_units_and_transitions(self):
        for key,dates in [('HDFCSENSEX',{'2021-01':100,'2021-02':10,'2024-01':10,'2024-02':1}),
                          ('NIFTYBEES',{'2019-11':10,'2019-12':1}),('GOLDBEES',{'2019-11':100,'2019-12':1})]:
            rows = self.result(key,self.read(key))['observations']
            for r in rows:
                month = r['date'][:7]
                if month in dates:
                    self.assertAlmostEqual(r['reported']/dates.pop(month),r['nav'])
            self.assertFalse(dates)

    def test_no_stale_nav_or_silent_substitution(self):
        key = 'JUNIORBEES'
        for day,value in [('2025-12-31',100),('2025-01-31',None),('2025-01-31',math.inf),('2025-01-31',10)]:
            raw = self.read(key)
            raw['navs'][day]=value
            with self.assertRaises(ValueError):
                self.result(key,raw)
        raw = self.read(key)
        raw['info']['schemeCode']='999999'
        with self.assertRaises(ValueError):
            self.result(key,raw)

    def replay(self, transform=lambda files:files):
        files = [(monthly.LOCAL/(k+'.csv')).read_bytes() for k in
                 ('index-monthly','index-windows','repo-changes')]
        return ref.history(*transform(files),self.rows,ref.annual(self.index,self.rows))['points']

    def test_replay_overlap(self):
        points = self.replay()
        self.assertEqual(len(points),31)
        self.assertEqual(points[0]['previous'],'2023-05-31')
        self.assertEqual(points[-2]['dashboard'],'2025-11-30')
        self.assertEqual(points[-2]['date'],'2025-11-28')
        self.assertEqual([(r['since'],r['repo']) for r in points if r['prior']!=r['repo']],
                         [('2025-02-07',6.25),('2025-04-09',6),('2025-06-06',5.5),('2025-12-05',5.25)])

    def test_replay_refuses_bad_sources(self):
        for i,a,b in [(0,b'3.70',b'3.71'), (0,b'6.40',b'6.50'), (0,b'4.11',b'nan'),
                      (0,b'2023-06-30',b'2023-07-31'),(1,b',3,',b',12,'),
                      (2,b'2025-02-07',b'2025-06-06'),(2,b'6.50',b'inf')]:
            def alter(files):
                self.assertIn(a,files[i])
                files[i] = files[i].replace(a,b,1)
                return files
            with self.subTest(index=i,value=a),self.assertRaises(ValueError):
                self.replay(alter)

    def test_no_lookahead_over_weekend(self):
        def shift(files):
            files[2] = files[2].replace(b'2025-12-05',b'2025-11-29')
            return files
        points = self.replay(shift)
        self.assertEqual(points[-2]['repo'],5.5)
        self.assertEqual(points[-1]['prior'],5.5)
        self.assertEqual(points[-1]['repo'],5.25)
