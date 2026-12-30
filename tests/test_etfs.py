import csv
import unittest

from research import etfs, monthly


class MarketPrices(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with (monthly.LOCAL/'monthly.csv').open() as f:
            cls.rows = list(csv.DictReader(f))
        cls.calendar = {r['month']:r['date'] for r in cls.rows}
        cls.raw = (monthly.LOCAL/'juniorbees.csv').read_bytes()

    def test_rebuild_all_endpoints(self):
        panel = etfs.prepare(self.rows)
        self.assertEqual(len(panel),7)
        for symbol, info in panel.items():
            self.assertEqual(len(info['returns']),12*(2026-info['start']))
            self.assertEqual(info['last'],'2025-12-31')
            with (monthly.LOCAL/(symbol.lower()+'.csv')).open() as file:
                prices = {r['Date']:float(r['Close']) for r in csv.DictReader(file)}
            for offset,value in enumerate(info['returns']):
                year,m = info['start']+offset//12,offset%12+1
                a = self.calendar[f'{year}-{m:02}']
                b = self.calendar[f'{year}-{m-1:02}'] if m>1 else self.calendar[f'{year-1}-12']
                self.assertAlmostEqual(value,100*(prices[a]-prices[b])/prices[b])

    def test_missing_anchor_and_wrong_close(self):
        for bad in ('2007-12','2008-10'):
            calendar = {**self.calendar,bad:bad+'-01'}
            with self.assertRaisesRegex(ValueError,'unmatched'):
                etfs.align(self.raw,calendar,2008)

    def test_dates_schema_and_bad_prices(self):
        lines = self.raw.splitlines(keepends=True)
        i = next(i for i,line in enumerate(lines) if line.startswith(b'2008-01'))
        for k,value in [(0,lines[i-1].split(b',')[0]),(4,b'nan'),(4,b'0'),(4,b'0.01'),(6,b'XX')]:
            changed = lines.copy()
            row = lines[i].split(b',')
            row[k] = value
            changed[i] = b','.join(row)
            with self.assertRaises(ValueError):
                etfs.align(b''.join(changed),self.calendar,2008)
        with self.assertRaisesRegex(ValueError,'schema'):
            etfs.align(self.raw.replace(b'Close',b'NAV',1),self.calendar,2008)

    def test_sensex_early_history_excluded(self):
        raw = (monthly.LOCAL/'hdfcsensex.csv').read_bytes()
        with self.assertRaises(ValueError):
            etfs.align(raw,self.calendar,2018)
        self.assertEqual(len(etfs.align(raw,self.calendar,2019)['returns']),84)
