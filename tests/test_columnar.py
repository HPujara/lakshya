import importlib.util
import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from research import audit, columnar as col, monthly


class SourceTests(unittest.TestCase):
    def test_training_keeps_labels_separate(self):
        inventory,tables=col.read_tables(monthly.LOCAL)
        self.assertEqual(len(inventory),64)
        self.assertEqual(len(tables['features']['rows']),228)
        self.assertFalse(any(k.startswith('next_') for k,_ in tables['features']['columns']))
        self.assertEqual(tables['training']['rows'][0][-2:],tables['market']['rows'][12][3:5])
        self.assertIsNone(tables['features']['rows'][0][6])


@unittest.skipUnless(importlib.util.find_spec('pyarrow'),'Optional PyArrow installation needed')
class ParquetTests(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
        for name in set(audit.PINS)|audit.CLEAN|{'research.sqlite'}:
            shutil.copyfile(monthly.LOCAL/name,self.root/name)

    def test_round_trip_and_read_only_check(self):
        with self.assertRaisesRegex(ValueError,'Missing'):
            col.snapshot(self.root,True)
        self.assertFalse((self.root/'parquet').exists())
        folder,report=col.snapshot(self.root)
        self.assertEqual(report['files']['market']['rows'],240)
        self.assertEqual(report['files']['cpi_monthly']['rows'],156)
        self.assertEqual(report['files']['features']['rows'],228)
        before={p.name:p.stat().st_mtime_ns for p in folder.iterdir()}
        self.assertEqual((folder,report),col.snapshot(self.root,True))
        self.assertEqual((folder,report),col.snapshot(self.root))
        self.assertEqual(before,{p.name:p.stat().st_mtime_ns for p in folder.iterdir()})

    def test_altered_manifest_fails_closed(self):
        folder,meta=col.snapshot(self.root)
        meta['files']['training']['rows']+=1
        (folder/'manifest.json').write_text(json.dumps(meta))
        with self.assertRaisesRegex(ValueError,'manifest mismatch'):
            col.snapshot(self.root)

    def test_same_row_count_but_changed_value(self):
        pa,pq=col.engine()
        folder,_=col.snapshot(self.root)
        path=folder/'features.parquet'
        t=pq.read_table(path)
        values=t.column(2).to_pylist()
        values[0]+=1
        pq.write_table(t.set_column(2,t.schema.field(2),pa.array(values)),path)
        with self.assertRaisesRegex(ValueError,'values disagree'):
            col.snapshot(self.root,True)

    def test_no_partial_snapshots_after_write_error(self):
        _,pq=col.engine()
        with patch.object(pq,'write_table',side_effect=OSError('simulated disk failure')):
            with self.assertRaises(OSError):
                col.snapshot(self.root)
        self.assertEqual(list((self.root/'parquet').iterdir()),[])
