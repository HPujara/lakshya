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

    def test_ewma_chronology(self):
        rows=[dict(x,vol=12.0) for x in self.rows]
        rows[60]['vol']=24
        predictions=volatility.evaluate(rows)
        self.assertEqual(predictions[0]['month'],'2011-01')
        self.assertAlmostEqual(predictions[0]['EWMA'],12)
        self.assertAlmostEqual(predictions[1]['EWMA']**2,144+(576-144)*(1-2**(-1/3)))
        self.assertAlmostEqual(predictions[4]['EWMA']**2-144,(predictions[1]['EWMA']**2-144)/2)
        rows[0]['vol']=0
        with self.assertRaisesRegex(ValueError,'positive'):
            volatility.evaluate(rows)

    def test_paired_resampling(self):
        self.assertEqual(volatility.resample([1.5]*13,6),[1.5,1.5])
        self.assertEqual(volatility.resample([1,2,3,4],4),[2.5,2.5])
        x=[1,8,-5,0,1,-3,2,0]
        self.assertEqual(volatility.resample(x,3),volatility.resample(x,3))
        self.assertEqual(volatility.resample(x,2),[-v for v in reversed(volatility.resample([-v for v in x],2))])
        for values,block in [([],2),([1,2],3),([1,2],0),([1,float('nan')],1)]:
            with self.assertRaises(ValueError):
                volatility.resample(values,block)

    def test_volatility_summary_and_calendar_checks(self):
        records=volatility.evaluate(self.rows)
        summary=volatility.diagnostics(records)
        for s in summary:
            self.assertEqual(len(s['yearly']),12)
            self.assertAlmostEqual(sum(s['yearly'])/12,s['mae'])
            self.assertAlmostEqual(s['mae']-summary[0]['mae'],s['gap'])
            self.assertEqual(s['wins'],sum(abs(r[s['model']]-r['actual'])<abs(r['Last month']-r['actual']) for r in records))
        self.assertEqual(summary[0]['ties'],144)
        self.assertEqual(summary[2]['wins'],74)
        with self.assertRaises(ValueError):
            volatility.diagnostics(records[1:])
        records[1]['through']=records[1]['month']
        with self.assertRaises(ValueError):
            volatility.diagnostics(records)
