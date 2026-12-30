"""Build one offline file for local use. Do not redistribute without data rights."""
import base64
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def build():
    source = (ROOT / 'index.html').read_text(encoding='utf8')
    css = (ROOT / 'app/style.css').read_text(encoding='utf8')
    mark = base64.b64encode((ROOT / 'app/mark.svg').read_bytes()).decode()
    source = source.replace('href="app/mark.svg"', f'href="data:image/svg+xml;base64,{mark}"')
    source = source.replace('<link rel="stylesheet" href="app/style.css">', '<style>'+css+'</style>')
    hashes = []
    for path in ['data/series.js', 'data/validation.js', 'data/funds.js', 'app/engine.js', 'app/rules.js', 'app/projection.js', 'app/age.js', 'app/costs.js', 'app/year-tax.js', 'app/year-tax-ui.js', 'app/bond-quote.js', 'app/later-ui.js', 'app/adaptive.js', 'app/sales-ui.js', 'app/edition.js', 'app/replay.js', 'app/history-ui.js', 'app/product-rules.js', 'app/products.js', 'app/benefits.js', 'app/scheme-history.js', 'app/scheme-history-ui.js', 'app/pension-examples.js', 'app/pension-examples-ui.js', 'app/recurring.js', 'app/product-ui.js', 'app/income.js', 'app/income-ui.js', 'app/markets.js', 'app/references.js', 'app/benchmarks.js', 'app/benchmark-ui.js', 'app/mix-history.js', 'app/mix-history-ui.js', 'app/reference-ui.js', 'app/history-checks.js', 'app/checks-ui.js', 'app/dollar-costs.js', 'app/markets-ui.js', 'app/household.js', 'app/goal-budget.js', 'app/goal-markets.js', 'app/goal-budget-ui.js', 'app/study-ui.js', 'app/allocation.js', 'app/life.js', 'app/scenarios-ui.js', 'app/guide.js', 'app/review.js', 'app/review-ui.js', 'app/ml-policy.js', 'app/plan-writer.js', 'app/ml-ui.js', 'app/unit-lab.js', 'app/unit-ui.js', 'app/fund-assistant.js', 'app/fund-ui.js', 'app/ui.js']:
        js = (ROOT / path).read_text(encoding='utf8')
        js = js.replace('href="docs/methods.md"', 'href="Lakshya/docs/methods.md"')
        if '</script' in js.lower():
            raise ValueError('Inline script contains an end tag')
        signature = base64.b64encode(hashlib.sha256(js.encode('utf8')).digest()).decode()
        hashes.append("'sha256-"+signature+"'")
        source = source.replace(f'<script src="{path}"></script>', '<script>'+js+'</script>')
    source = source.replace("script-src 'self' file:", 'script-src '+' '.join(hashes))
    if re.search(r'<script src=|<link rel="stylesheet"', source):
        raise ValueError('A local dependency was not embedded')
    return source


if __name__ == '__main__':
    output = ROOT.parent/'Lakshya.html'
    marker = '<!-- Lakshya generated local preview -->'
    if output.exists() and not output.read_text(encoding='utf8').startswith(marker):
        raise FileExistsError('Refusing to overwrite an unrelated file')
    output.write_text(marker+'\n'+build(), encoding='utf8', newline='\n')
    print('Built', output)