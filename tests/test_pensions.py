import tempfile
import unittest
from pathlib import Path

from research import monthly, pensions as p


class PensionRecords(unittest.TestCase):
    def setUp(self):
        self.rows = ['scheme,manager,' + ','.join(
            [f'fy{i}' for i in range(2016, 2026)] + [f'check{i}' for i in p.WINDOWS])]
        self.rows += [f'{s},{m}' + ',10' * 15 for s in 'ECG' for m in p.MANAGERS]
        self.lic = 'option,annual\n' + ''.join(f'{key},60000\n' for key in 'ABCDEFGHIJ')

    def test_compound_checks(self):
        result = p.parse('\n'.join(self.rows).encode())
        self.assertEqual(result['checks'], 90)
        self.assertLess(result['maxGap'], 1e-10)
        self.assertEqual(result['funds']['UTI']['G'], [10] * 10)
        for gap in ['9.97', 'NaN']:
            with self.assertRaises(ValueError):
                p.parse(('\n'.join(self.rows)[:-2] + gap).encode())

    def test_missing_or_wrong_scheme(self):
        valid = '\n'.join(self.rows)
        for raw in ['\n'.join(self.rows[:-1]), valid.replace('E,HDFC', 'C,HDFC'),
                    valid.replace('fy2016', 'fy2015'), valid.replace(',10,', ',nan,')]:
            with self.assertRaises(ValueError):
                p.parse(raw.encode())

    def test_annuity_integrity(self):
        self.assertEqual(len(p.annuities(self.lic.encode())['amounts']), 10)
        for bad in ['X,60000', 'J,0', 'J,1000000', '', 'J,1,2']:
            with self.assertRaises(ValueError):
                p.annuities(self.lic.replace('J,60000', bad).encode())

    def test_hash_enforced(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'nps-tier1.csv').write_bytes('\n'.join(self.rows).encode())
            (root / 'annuity-illustration.csv').write_bytes(self.lic.encode())
            with self.assertRaisesRegex(ValueError, 'hash'):
                p.build(root)

    @unittest.skipUnless((monthly.LOCAL / 'nps-tier1.csv').exists(), 'Private annual data')
    def test_local_sources(self):
        data = p.build(monthly.LOCAL)
        self.assertEqual(data['tier']['checks'], 90)
        self.assertLess(data['tier']['maxGap'], .014)
        self.assertEqual(data['annuity']['amounts']['J'], 63300)
