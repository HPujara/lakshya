import unittest
from research import prepare


class DataChecks(unittest.TestCase):
    def setUp(self):
        self.raw = prepare.SOURCE.read_bytes()
        self.data = prepare.parse(self.raw)

    def test_bounds(self):
        self.assertEqual(len(self.data), 23)
        self.assertEqual(self.data[2008], -51.3)
        self.assertEqual(self.data[2025], 11.9)

    def test_bad_data(self):
        for record in [b'2008,nan', b'2008,-100', b'2007,3', b'2027,4', b'2008,8,9']:
            with self.assertRaises(ValueError):
                prepare.parse(self.raw.replace(b'2008,-51.3', record))

    def test_no_future_leakage(self):
        results = prepare.backtest(self.data)
        self.assertEqual(len(results), 21)
        self.assertEqual(max(r['year'] for r in results), 2022)
        for changed in range(2013, 2026):
            other = prepare.backtest({**self.data, changed: 200})
            for old, new in zip(results, other):
                if old['year'] < changed:
                    self.assertEqual(old, new)
                elif old['year'] == changed:
                    for key in ('low', 'high', 'loss_probability'):
                        self.assertEqual(old[key], new[key])

    def test_scores(self):
        score = prepare.score([-1, 1], 0)
        self.assertEqual(score['brier'], .25)
        self.assertEqual(score['crps'], .5)
        self.assertEqual(score['covered'], 1)
        self.assertEqual(prepare.score([2], 1)['crps'], 1)

    def test_block_new_year(self):
        with self.assertRaises(ValueError):
            prepare.parse(self.raw+b'\n2026,10')