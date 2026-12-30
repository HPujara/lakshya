"""Run in the ML environment. The API checks exercise ASGI without opening sockets."""
import asyncio
import importlib.util
import json
from pathlib import Path
import time
import unittest
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
HAS_ML=all(importlib.util.find_spec(n) for n in ('pandas','lightgbm','catboost','torch','sklearn'))
HAS_API=all(importlib.util.find_spec(n) for n in ('fastapi','httpx'))
BUILT=(ROOT/'data/funds.js').exists()


@unittest.skipUnless(HAS_ML,'Install the risk environment')
class RiskTests(unittest.TestCase):
    def test_label_includes_origin_and_excludes_later_price(self):
        import numpy as np
        from research.fund_panel import examples
        days=np.arange('2017-01-01','2020-02-02',dtype='datetime64[D]')
        values=np.ones(len(days))*100
        values[days==np.datetime64('2019-01-10')]=80
        original=examples(days,values,'D')
        row=next(x for x in original if x[0]=='2018-01-31')
        self.assertAlmostEqual(row[2],.2)
        self.assertEqual(row[1],'2019-01-31')
        values[days>np.datetime64('2019-01-31')]=20
        self.assertEqual(row,next(x for x in examples(days,values,'D') if x[0]==row[0]))
        values[days==np.datetime64('2019-01-10')]=75
        updated=next(x for x in examples(days,values,'D') if x[0]==row[0])
        self.assertEqual(updated[3:],row[3:])
        self.assertEqual(updated[2],.25)

    def test_right_censor_and_gap(self):
        import numpy as np
        from research.fund_panel import examples
        days=np.arange('2017-01-01','2019-03-01',dtype='datetime64[D]')
        days=days[(days<np.datetime64('2018-05-01'))|(days>np.datetime64('2018-06-15'))]
        a=examples(days,np.ones(len(days)),'E')
        self.assertIsNone(next(x for x in a if x[0]=='2018-01-31')[2])
        self.assertIsNone(a[-1][2])
        with self.assertRaises(ValueError):
            examples(days[::-1],np.ones(len(days)),'H')

    def test_panel_identity_and_duplicate_keys(self):
        from research.fund_panel import read
        with self.assertRaises(ValueError):
            read('{"info":{},"info":{}}','123456')
        with self.assertRaises(ValueError):
            read('{"info":{"schemeCode":"123457"},"navs":{}}','123456')

    def test_embargo_and_manager_holdout(self):
        import pandas as pd
        from research.train_funds import split,metrics
        d=pd.DataFrame(dict(day=['2018-01','2019-03','2018-01','2020-01'],until=['2019-01-31','2020-03-31','2019-01-31','2021-01-31'],
                            held=[False,False,True,True],target=[.1,.2,.3,.4]))
        a,b=split(d,'2020-01','2020-12')
        self.assertEqual(list(a.index),[0])
        self.assertEqual(list(b.index),[3])
        score=metrics([.1,.3],[.2,.2])
        self.assertAlmostEqual(score['pinball'],.05)
        self.assertEqual(score['coverage'],.5)

    @unittest.skipUnless(BUILT,'Needs the local research run')
    def test_scores_recomputed_and_shap_reconstructed(self):
        import pandas as pd
        from research.train_funds import metrics,STORE
        root=STORE/'runs'/(STORE/'last-run.txt').read_text()
        bundle=json.loads((root/'bundle.json').read_bytes())
        df=pd.concat([pd.read_csv(f) for f in root.glob('*.csv')])
        for label,reported in bundle['results']['all'].items():
            score=metrics(df.target,df[label])
            self.assertAlmostEqual(reported['pinball'],score['pinball'],places=10)
        for row in bundle['funds']:
            self.assertAlmostEqual(row['raw'],row['base']+sum(row['factors'].values()),places=7)


class MemoryLoop(asyncio.BaseEventLoop):
    """In-process scheduler for ASGI transports on machines without socketpair."""
    class Timer:
        def select(self,timeout):
            time.sleep(min(timeout if timeout is not None else .001,.005))
            return []
    def __init__(self):
        super().__init__()
        self._selector=self.Timer()
    def _process_events(self,events):
        pass
    def _write_to_self(self):
        pass


@unittest.skipUnless(HAS_API and BUILT,'Needs FastAPI and a trained snapshot')
class ServiceTests(unittest.TestCase):
    def test_api(self):
        import httpx
        from research import service as s
        async def run():
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=s.app),base_url='http://testserver') as c:
                self.assertEqual((await c.get('/v1/metrics')).status_code,200)
                self.assertEqual((await c.get('/v1/funds/000000')).status_code,404)
                self.assertEqual((await c.get('/v1/funds/149296')).status_code,200)
                payload={'question':'What if I retire at 50?'}
                self.assertEqual((await c.post('/v1/ask',json=payload)).json()['tool'],'retire')
                self.assertEqual((await c.post('/v1/ask',json={**payload,'extra':0})).status_code,422)
                self.assertEqual((await c.post('/v1/ask',json=payload,headers={'origin':'https://invalid.example'})).status_code,403)
                payload['mode']='ollama'
                with patch.object(s,'generate',side_effect=[{'tool':'retire','args':{'end':50}},{'explanation':'You will get 999999999 rupees'}]):
                    result=(await c.post('/v1/ask',json=payload)).json()
                    self.assertEqual(result['tool'],'retire')
                    self.assertNotIn('999999999',str(result))
                with patch.object(s,'generate',return_value={'tool':'retire','args':{'end':75}}):
                    self.assertEqual((await c.post('/v1/ask',json=payload)).json()['tool'],'clarify')
        with asyncio.Runner(loop_factory=MemoryLoop) as runner:
            runner.run(asyncio.wait_for(run(),timeout=40))
