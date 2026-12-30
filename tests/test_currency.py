import unittest

from research import monthly, references as ref


class AdditionalMarkets(unittest.TestCase):
    def test_rolling_trust_windows(self):
        raw = (monthly.LOCAL / 'nifty-trusts.csv').read_bytes()
        points = list(ref.records((monthly.LOCAL / 'index-monthly.csv').read_bytes(),
                                  ['dashboard', *ref.INDICES]))
        changes = ref.trust_returns(raw, points)
        self.assertEqual(len(changes), 31)
        self.assertEqual(changes[-1], -.39)
        for bad in [raw.replace(b'25.48', b'26.48'), raw.replace(b'1.33', b'-1.33'),
                    raw.replace(b'2025-12', b'2025-11'), raw.replace(b'2.88', b'nan')]:
            with self.assertRaises(ValueError):
                ref.trust_returns(bad, points)

    def test_fx_windows(self):
        raw = (monthly.LOCAL / 'fx-inr.csv').read_bytes()
        z = ref.exchange_rates(raw)
        self.assertEqual(z['months'][0], ['2005-12', 45.5633])
        self.assertEqual(z['months'][-1], ['2025-12', 90.035])
        for bad in [raw.replace(b'2005-12', b'2006-01'), raw.replace(b'45.5633', b'0'),
                    raw.replace(b'45.5633', b'nan'), raw[:raw.index(b'2025-12')]]:
            with self.assertRaises(ValueError):
                ref.exchange_rates(bad)
