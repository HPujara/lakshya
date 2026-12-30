import unittest
from research import benchmarks as b, monthly


class Checks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = (monthly.LOCAL/'bond-dashboard.csv').read_bytes()
        cls.points = list(b.references.records((monthly.LOCAL/'index-monthly.csv').read_bytes(),
                                              ['dashboard', *b.references.INDICES]))

    def test_all_windows(self):
        monthly.check(self.raw,b.BONDS)
        data,checks = b.debt(self.raw,self.points)
        self.assertEqual(checks,375)
        self.assertEqual(data['gov'][-1],dict(pct=.23,ytm=6.73,duration=6.76))
        self.assertEqual(data['bill'][0]['pct'],.55)

    def test_mislabelled_dates_corrupt_windows_and_missing_rows(self):
        for a,z in [(b'2023-06-30',b'2023-07-31'),(b'gov',b'corp'),(b'-0.40',b'0.40'),
                    (b'7.29',b'nan'),(b'6.37',b'-1')]:
            with self.subTest(column=a),self.assertRaises(ValueError):
                b.debt(self.raw.replace(a,z,1),self.points)
        with self.assertRaises(ValueError):
            b.debt(self.raw.split(b'2025-12-31')[0],self.points)
