"""Live structured-output benchmark, distinct from deterministic and simulated tests."""
import json
import re
import subprocess
from . import service as api


def evaluate():
    rows=json.loads(subprocess.check_output(['node','research/assistant_eval.js','--cases'],cwd=api.ROOT))
    results=[]
    for case in rows:
        question=case['question']
        proposed=api.generate(api.SYSTEM,question,api.CALL)
        if not isinstance(proposed,dict):
            proposed={}
        reply,completion=api.finish(question,proposed)
        expected={key:case[key] for key in ['tool','args']}
        reference=api.engine(question,expected)
        allowed=re.findall(r'\d+',json.dumps(reference['facts']+reference['notes'],ensure_ascii=False))
        generated=re.findall(r'\d+',str(completion))
        results.append(dict(tool=proposed.get('tool')==expected['tool'],exact=proposed==expected,
            guarded=all(reply[k]==expected[k] for k in expected),
            refused=proposed.get('tool')=='refuse' if case['tool']=='refuse' else None,
            extraNumbers=any(s not in allowed for s in generated),
            wrongFigures=reply['facts']!=reference['facts']))
    metrics={k:sum(values)/len(values) for k in results[0] if (values:=[r[k] for r in results if r[k] is not None])}
    output=dict(model=api.MODEL,questions=len(rows),rates=metrics,results=results)
    (api.STORE/'llm-eval.json').write_text(json.dumps(output,indent=2))
    print(metrics)


if __name__=='__main__':
    evaluate()
