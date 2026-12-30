"""Check the local preview and write a deterministic, private release inventory."""
import hashlib
import json
from pathlib import Path

from package_app import ROOT, build


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def inventory():
    package = json.loads((ROOT / 'package.json').read_text(encoding='utf8'))
    lock = json.loads((ROOT / 'package-lock.json').read_text(encoding='utf8'))
    version = package['version']
    preview = (ROOT.parent / 'Lakshya.html').read_bytes()
    expected = ('<!-- Lakshya generated local preview -->\n' + build()).encode()
    if expected != preview:
        raise ValueError('Rebuild the standalone preview before archiving.')
    if (lock['version'] != version or lock['packages']['']['version'] != version
            or f'Lakshya v{version} '.encode() not in preview):
        raise ValueError('Mismatched version metadata.')
    sources = [ROOT / f for f in ('index.html', 'package.json', 'package-lock.json',
                                  'data/series.js', 'data/validation.js', 'data/funds.js', 'Build and test.cmd', 'Start AI.cmd', 'requirements.txt')]
    for folder in ('app', 'research', 'tests'):
        sources += [p for p in (ROOT / folder).iterdir()
                    if p.suffix in ('.js', '.css', '.svg', '.py')]
    hashes = {p.relative_to(ROOT).as_posix(): digest(p.read_bytes().replace(b'\r\n', b'\n'))
              for p in sources}
    return {'version': version, 'standalone_sha256': digest(preview), 'lf_source_sha256': hashes}


if __name__ == '__main__':
    output = ROOT / '.tmp' / 'release.json'
    output.parent.mkdir(exist_ok=True)
    output.write_text(json.dumps(inventory(), indent=2, sort_keys=True)+'\n',
                      encoding='utf8', newline='\n')
    print('Verified local build and wrote', output)
