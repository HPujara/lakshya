"""Optional versioned Parquet snapshots of the verified local research database."""
import argparse
from contextlib import closing
from hashlib import sha256
import json
from pathlib import Path
import sqlite3
import tempfile

if __package__:
    from . import audit, monthly
else:
    import audit, monthly

TABLES = {
    'source_file': 'name',
    'cpi_release': 'released',
    'cpi_monthly': 'period',
    'market': 'period',
    'features': 'forecast_month',
    'training': 'forecast_month'
}
# Keep the same ISO date and calendar month strings as the browser and SQLite.
TYPES = {'TEXT':'string', 'REAL':'float64', 'INTEGER':'int64'}


def engine():
    try:
        import pyarrow as pa
        import pyarrow.parquet as pq
    except ImportError as error:
        raise RuntimeError('Install the optional PyArrow dependency for Parquet support.') from error
    return pa,pq


def digest(value):
    raw=json.dumps(value,sort_keys=True,allow_nan=False,separators=(',',':')).encode()
    return sha256(raw).hexdigest()


def read_tables(root):
    files=audit.verify(root)
    contents={}
    with closing(sqlite3.connect((root/'research.sqlite').resolve().as_uri()+'?mode=ro',uri=True)) as db:
        db.execute('BEGIN')
        for name,order in TABLES.items():
            cols=[(row[1],TYPES[row[2]]) for row in db.execute(f'PRAGMA table_info({name})')]
            rows=db.execute(f'SELECT * FROM {name} ORDER BY {order}').fetchall()
            contents[name]=dict(columns=cols,rows=rows)
        market=contents['market']['rows']
        features=contents['features']['rows']
        outcomes={r[0]:(r[3],r[4]) for r in market}
        december={r[1]:r[2] for r in contents['cpi_release']['rows']}
        expected=[(*r,december.get(r[-1]),*outcomes[r[0]]) for r in features]
        if expected!=contents['training']['rows']:
            raise ValueError('Unexpected labels or CPI values in training view')
    return audit.fingerprint(files),contents


def compare_file(pa,pq,path,source):
    table=pq.read_table(path)
    schema=pa.schema([(name,getattr(pa,kind)()) for name,kind in source['columns']])
    if table.schema!=schema or table.num_rows!=len(source['rows']):
        raise ValueError(f'Parquet schema or row count differs in {path.name}')
    if list(zip(*(col.to_pylist() for col in table.columns)))!=source['rows']:
        raise ValueError(f'Parquet values disagree in {path.name}')
    return dict(rows=table.num_rows,sha256=sha256(path.read_bytes()).hexdigest())


def manifest(folder,inventory,contents,version):
    pa,pq=engine()
    files={name:compare_file(pa,pq,folder/(name+'.parquet'),source)
           for name,source in contents.items()}
    return dict(format=1,pyarrow=pa.__version__,inventory=inventory,version=version,files=files)


def check(folder,inventory,contents,version):
    expected={name+'.parquet' for name in TABLES}|{'manifest.json'}
    if not folder.is_dir() or {p.name for p in folder.iterdir()}!=expected:
        raise ValueError('Missing or unexpected files in Parquet snapshot')
    saved=json.loads((folder/'manifest.json').read_text(encoding='utf8'))
    if manifest(folder,inventory,contents,version)!=saved:
        raise ValueError('Parquet manifest mismatch')
    return saved


def snapshot(root,check_only=False):
    pa,pq=engine()
    inventory,contents=read_tables(root)
    version=digest([1,pa.__version__,inventory,contents])
    store=root/'parquet'
    folder=store/version
    if folder.exists() or check_only:
        return folder,check(folder,inventory,contents,version)
    store.mkdir(exist_ok=True)
    # Write beside the final folder, then expose the complete snapshot in one rename.
    with tempfile.TemporaryDirectory(dir=store) as temp:
        staging=Path(temp)/'staging'
        staging.mkdir()
        for name,source in contents.items():
            columns={}
            for i,(field,kind) in enumerate(source['columns']):
                columns[field]=pa.array([r[i] for r in source['rows']],type=getattr(pa,kind)())
            pq.write_table(pa.table(columns),staging/(name+'.parquet'),compression='zstd')
        summary=manifest(staging,inventory,contents,version)
        (staging/'manifest.json').write_text(json.dumps(summary,indent=2)+'\n',encoding='utf8')
        if read_tables(root)!=(inventory,contents):
            raise ValueError('The research inputs changed during export')
        staging.rename(folder)
    return folder,summary


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true',help='Verify only. Refuse to create a missing snapshot.')
    args=parser.parse_args()
    folder,record=snapshot(monthly.LOCAL,args.check)
    print('Verified',folder)
    for table,stats in record['files'].items():
        print(table,stats['rows'],'rows',stats['sha256'][:12])
