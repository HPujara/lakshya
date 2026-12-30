"""Read candidate drops automatically. Keep approved research inputs intact."""
from datetime import date
from hashlib import sha256
import json
from pathlib import Path
import tempfile
import sys

if __package__:
    from . import refresh, monthly
else:
    import refresh, monthly


def alerts(name, records):
    field = 'close' if name in refresh.PRICES else 'nav' if name.endswith('.json') else None
    if not field:
        return []
    flags = []
    previous = None
    for (d, _), row in sorted(records.items()):
        day = date.fromisoformat(d)
        value = row[field]
        if previous:
            prior, old = previous
            if (day-prior).days>8:
                flags.append(dict(day=d, issue='gap', days=(day-prior).days))
            if abs(value/old-1)>.2:
                flags.append(dict(day=d, issue='move', pct=100*(value/old-1)))
        previous = day,value
    return flags


def stage(root):
    inbox = root/'incoming'
    if not inbox.exists():
        return None
    if inbox.is_symlink() or not inbox.is_dir() or inbox.resolve().parent!=root.resolve():
        raise ValueError('Expected a local incoming directory')
    if not any(inbox.iterdir()):
        return None
    paths = sorted(inbox.iterdir())
    if any(p.is_symlink() or not p.is_file() or p.name not in refresh.PINS or p.stat().st_size>50000000 for p in paths):
        raise ValueError('Incoming folder expects known files of at most 50 MB each')
    dest = root/'candidates'
    dest.mkdir(exist_ok=True)
    if dest.is_symlink() or dest.resolve().parent!=root.resolve():
        raise ValueError('Unexpected staging directory')
    with tempfile.TemporaryDirectory(dir=dest) as tmp:
        work = Path(tmp)/'batch'
        work.mkdir()
        for path in paths:
            (work/path.name).write_bytes(path.read_bytes())
        report = refresh.compare(root,work)
        for f in report['files']:
            name=f['name']
            data=refresh.parse(name,(work/name).read_bytes())
            f['flags']=alerts(name,data)
            f['rows']=len(data)
        report['approved']=False
        raw=json.dumps(report,sort_keys=True,indent=2,allow_nan=False).encode()
        code=sha256(raw).hexdigest()
        (work/'review.json').write_bytes(raw)
        target=dest/code
        if not target.exists():
            work.rename(target)
        if target.is_symlink() or not target.is_dir() or target.resolve().parent!=dest.resolve():
            raise ValueError('Unexpected candidate location')
        expected={f['name']:f['candidate'] for f in report['files']}
        expected['review.json']=code
        if {p.name for p in target.iterdir()}!=set(expected):
            raise ValueError('Candidate inventory changed')
        for name,digest in expected.items():
            f=target/name
            if f.is_symlink() or sha256(f.read_bytes()).hexdigest()!=digest:
                raise ValueError('Unexpected change to frozen candidate')
        return target


if __name__=='__main__':
    try:
        target=stage(monthly.LOCAL)
    except (OSError,ValueError,KeyError,TypeError,OverflowError) as e:
        sys.exit('Incoming files failed review. Approved files unchanged. '+str(e))
    if target:
        print('Incoming references isolated for review:',target/'review.json')
