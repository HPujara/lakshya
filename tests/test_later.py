import json
import shutil
import tempfile
import unittest
from pathlib import Path

from research import intake, monthly, pensions, premium


class LaterEvidence(unittest.TestCase):
    def test_constant_series_and_no_lookahead(self):
        history = [5.] * 14
        results = premium.forecast(history, [{'bp':17.}, {'bp':6.}])
        self.assertEqual(results[0]['pred'],dict(Zero=0,Last=5.,Mean=5.,Ridge=5.))
        self.assertEqual(results[1]['pred']['Last'],17)
        self.assertEqual(results[1]['pred']['Mean'],9)
        self.assertEqual(history,[5.]*14)
        diff = premium.forecast(history,[{'bp':-4.}])
        self.assertEqual(results[0]['pred'],diff[0]['pred'])

    def test_regularization_with_known_normal_equations(self):
        fit=premium.ridge([[1,3],[3,3]],[1,3])
        self.assertAlmostEqual(fit([3,3]),2+2/3)
        self.assertAlmostEqual(fit([1,3]),2-2/3)
        self.assertEqual(premium.interval([4]*11),[4,4])
        with self.assertRaises(ValueError):
            premium.predictors([])

    def test_exact_dates_and_missing_values(self):
        price={(f'2026-{m:02}-{d:02}',''):dict(close=100,series='EQ')
               for m in range(1,12) for d in range(1,27)}
        nav={(d,'x'):dict(nav=100) for d,_ in price}
        self.assertEqual(len(premium.paired(price,nav,'x')),11)
        for bad in [None,0,120,float('nan')]:
            nav[('2026-01-26','x')]['nav']=bad
            with self.assertRaises(ValueError):
                premium.paired(price,nav,'x')
        with self.assertRaises(ValueError):
            premium.paired({},nav,'x')

    def test_monthly_pensions_reconcile_to_financial_year(self):
        tier=pensions.parse((monthly.LOCAL/'nps-tier1.csv').read_bytes())
        raw=(monthly.LOCAL/'nps-equity.csv').read_bytes()
        z=pensions.equity(raw,tier)
        self.assertEqual(len(z['series']),17)
        self.assertEqual(z['checks'],120)
        self.assertLess(z['gap'],.006)
        for bad in [raw.replace(b'2024-04',b'2024-03'),raw.replace(b'46.9278',b'44.9278')]:
            with self.assertRaises(ValueError):
                pensions.equity(bad,tier)
        tier['funds']['SBI']['E'][8]+=1
        with self.assertRaises(ValueError):
            pensions.equity(raw,tier)

    def test_candidate_snapshot_is_idempotent_and_preserves_baseline(self):
        with tempfile.TemporaryDirectory() as work:
            root=Path(work)
            self.assertIsNone(intake.stage(root))
            folder=root/'incoming'
            folder.mkdir()
            name='repo-changes.csv'
            shutil.copyfile(monthly.LOCAL/name,root/name)
            old=(root/name).read_bytes()
            (folder/name).write_bytes(old.replace(b'6.25',b'6.23',1))
            target=intake.stage(root)
            self.assertEqual(intake.stage(root),target)
            report=json.loads((target/'review.json').read_bytes())
            self.assertTrue(report['review'])
            self.assertFalse(report['approved'])
            self.assertEqual(report['files'][0]['revised'],1)
            self.assertEqual((root/name).read_bytes(),old)
            (target/name).write_bytes(b'corrupted')
            with self.assertRaises(ValueError):
                intake.stage(root)
            (folder/'sample.txt').write_text('unknown')
            with self.assertRaises(ValueError):
                intake.stage(root)

    def test_large_moves_and_gaps_are_flagged(self):
        data={('2026-01-01',''):dict(close=20),('2026-01-15',''):dict(close=28)}
        issues=intake.alerts('niftybees.csv',data)
        self.assertEqual([r['issue'] for r in issues],['gap','move'])
