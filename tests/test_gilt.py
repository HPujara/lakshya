import csv
import unittest
from research import gilt, monthly


class GiltTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.navs,cls.reference=gilt.sources()
        with (monthly.LOCAL/'monthly.csv').open(encoding='utf8') as f:
            cls.equity=list(csv.DictReader(f))

    def test_dates_and_anchor(self):
        result=gilt.match(self.equity,self.navs,self.reference)
        self.assertEqual(len(result),217)
        self.assertEqual(result[0]['nav'],18.2465)
        self.assertEqual(result[-1]['nav'],66.3995)
        self.assertEqual([v['lag'] for v in result if v['lag']],[1,2,3,1])
        self.assertTrue(all(v['observed']<=v['date'] for v in result))
        amount=result[0]['nav']
        for item in result[1:]:
            amount*=1+item['gilt_pct']/100
        self.assertAlmostEqual(amount,result[-1]['nav'])

    def test_no_future_values(self):
        future={**self.navs,'2020-10-31':500}
        self.assertEqual(gilt.match(self.equity,future,self.reference),
                         gilt.match(self.equity,self.navs,self.reference))

    def test_missing_or_stale_values(self):
        navs={d:v for d,v in self.navs.items() if not '2020-10-25'<=d<='2020-10-30'}
        with self.assertRaisesRegex(ValueError,'Stale'):
            gilt.match(self.equity,navs,self.reference)
        with self.assertRaisesRegex(ValueError,'Unverified'):
            gilt.match(self.equity,self.navs,{**self.reference,'2009-09-30':123})
        with self.assertRaisesRegex(ValueError,'Invalid'):
            gilt.match(self.equity,{**self.navs,'2009-09-30':float('nan')},self.reference)

    def test_scheme_anchor(self):
        # Even if both sources agree, inconsistent factsheet evidence fails.
        with self.assertRaisesRegex(ValueError,'factsheet'):
            gilt.match(self.equity,{**self.navs,'2025-12-31':10},
                       {**self.reference,'2025-12-31':10})