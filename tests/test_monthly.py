import math
import unittest
from research import monthly, prepare, volatility


class MonthlyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        sources = []
        for kind,(name,_,_,_,sha) in enumerate(monthly.ARCHIVES):
            raw=(monthly.LOCAL/name).read_bytes()
            monthly.check(raw,sha)
            sources.append(monthly.read(raw,kind))
        cls.matched=monthly.reconcile(*sources)
        cls.rows,cls.issues=monthly.make_months(cls.matched,prepare.parse(prepare.SOURCE.read_bytes()))

    def test_sources(self):
        self.assertEqual(len(self.matched),6824)
        self.assertEqual(len(self.rows),240)
        self.assertEqual([row['year'] for row in self.issues],[2004,2005])
        self.assertEqual(self.rows[0]['month'],'2006-01')
        self.assertEqual(self.rows[-1]['month'],'2025-12')
        self.assertLess(self.rows[170]['total_return_pct'],-20)  # March 2020
        self.assertTrue(all(r['vol']>0 for r in self.rows))

    def test_reject_bad_inputs(self):
        with self.assertRaises(ValueError):
            monthly.check(b'tampered',monthly.ARCHIVES[0][-1])
        with self.assertRaises(ValueError):
            monthly.reconcile({1:5,2:8},{1:5,2:9})
        for bad in ['2021-01-01,234,','2021-01-02,nan,','2021-01-02,170,','2021-01-12,101,']:
            with self.assertRaises(ValueError):
                monthly.read(('date,tri,ntr\n2021-01-01,100,\n'+bad).encode(),1)
        with self.assertRaises(ValueError):
            monthly.read(b'date,close\n2023-01-01,123',1)

    def test_model_timing(self):
        baseline=volatility.evaluate(self.rows)
        self.assertEqual(len(baseline),144)
        self.assertEqual(baseline[-1]['month'],'2022-12')
        self.assertTrue(all(r['through']<r['month'] for r in baseline))
        altered=[{**row,'vol':300} if row['month']>='2020-03' else row for row in self.rows]
        changed=volatility.evaluate(altered)
        for a,b in zip(baseline,changed):
            if a['month']<='2020-03':
                for model in volatility.MODELS:
                    self.assertEqual(a[model],b[model])

    def test_ridge_math(self):
        # With one varying feature, centred slope is 2/(2+1).
        self.assertAlmostEqual(volatility.ridge([[0,0,0],[2,0,0]],[0,2],[2,0,0]),1+2/3)
        self.assertAlmostEqual(volatility.ridge([[1,1,1]]*10,[2]*10,[1,1,1]),2)

    def test_yearly_reconciliation(self):
        reference=prepare.parse(prepare.SOURCE.read_bytes())
        for year in range(2006,2026):
            months=[row for row in self.rows if int(row['month'][:4])==year]
            self.assertEqual(len(months),12)
            pct=100*(math.prod(1+row['total_return_pct']/100 for row in months)-1)
            self.assertAlmostEqual(pct,reference[year],delta=.05001)