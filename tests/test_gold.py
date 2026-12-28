import unittest
from research import gold,monthly,prepare


class GoldTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.gold=gold.closes(gold.raw_file())
        daily=monthly.read((monthly.LOCAL/'archive1.csv').read_bytes(),0)
        cls.rows,_=monthly.make_months(daily,prepare.parse(prepare.SOURCE.read_bytes()))

    def test_all_months_align(self):
        matches=[row for row in self.rows if row['month']>='2007-12']
        self.assertEqual(len(matches),217)
        for record in matches:
            date,level,count=self.gold[record['month']]
            self.assertEqual(date,record['date'])
            self.assertGreaterEqual(count,15)
            self.assertGreater(level,0)

    def test_bad_gold_data(self):
        for value in ['0','-20','nan','1234']:
            with self.assertRaises(ValueError):
                gold.closes(f'Date,Close\n2020-01-02,100\n2020-01-03,{value}'.encode())

    def test_mismatched_date_fails(self):
        invalid=list(self.rows)
        invalid[-1]={**invalid[-1],'date':'2025-12-01'}
        with self.assertRaises(ValueError):
            gold.paired(invalid)