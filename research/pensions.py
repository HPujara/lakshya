"""Separate financial-year histories and one fixed annuity illustration."""
import csv
import io
import math
if __package__:
    from . import monthly
else:
    import monthly

NPS='6ead4802273b8ef8eb6bed76dd07b7b71c7311cfcd128f2550ea76f2b7af4df5'
LIC='469c4bcdaa7e2f8057e5e014325160f908f65d3da529104a871b743212a58bff'
MANAGERS=['HDFC','ICICI','Kotak','LIC','SBI','UTI']
WINDOWS=[1,3,5,7,10]
REPORT='https://npstrust.org.in/sites/default/files/annual-reports-document/Final_NPS_Annual_Report_2025-26.pdf'
BROCHURE='https://originlic.licindia.in/documents/20121/1319704/LIC_Jeevan%2BAkshay%2BVII_Sales%2BBrochure_4%2Binch%2Bx%2B9%2Binch_Eng%2B_20082025.pdf/a60cff7b-f584-69bb-0b6e-0e5fe4b351a0?t=1755707362869#page=9'


def parse(raw):
    records=csv.DictReader(io.StringIO(raw.decode('utf8')))
    fields=['scheme','manager']+[f'fy{i}' for i in range(2016,2026)]+[f'check{i}' for i in WINDOWS]
    if records.fieldnames!=fields:
        raise ValueError('Unexpected Tier I columns')
    funds={}
    gaps=[]
    for expected,row in zip([(s,m) for s in 'ECG' for m in MANAGERS],records,strict=True):
        k,m=expected
        if None in row or (row['scheme'],row['manager'])!=expected:
            raise ValueError('Unexpected NPS scheme or pension manager')
        values=[float(row[f'fy{i}']) for i in range(2016,2026)]
        if not all(-100<x<200 for x in values):
            raise ValueError('Invalid NPS annual return')
        for years in WINDOWS:
            published=float(row[f'check{years}'])
            result=100*(math.prod(1+x/100 for x in values[-years:])**(1/years)-1)
            gap=abs(result-published)
            if not gap<=(.000001 if years==1 else .02):
                raise ValueError(f'Check {m} {k} {years}-year return')
            gaps.append(gap)
        funds.setdefault(m,{})[k]=values
    return dict(funds=funds,checks=len(gaps),maxGap=max(gaps),report=REPORT,hash=NPS)


def annuities(raw):
    rows=csv.DictReader(io.StringIO(raw.decode('utf8')))
    if rows.fieldnames!=['option','annual']:
        raise ValueError('Check annuity illustration columns')
    amounts={}
    for key,row in zip('ABCDEFGHIJ',rows,strict=True):
        if None in row or row['option']!=key or not 0<int(row['annual'])<1000000:
            raise ValueError('Unexpected option or payment')
        amounts[key]=int(row['annual'])
    return dict(amounts=amounts,source=BROCHURE,hash=LIC)


NAV_HASH = 'ce28a589924e628002453090a9ecc42c008c63d28022e515fd6028bbaa7d357d'


def equity(raw, tier):
    from datetime import date
    names = ['SBI','LIC','UTI','ICICI','Kotak','HDFC']
    fields = ['date','source']+[name+s for name in names for s in ('','3','12')]
    records = csv.DictReader(io.StringIO(raw.decode('utf8')))
    if records.fieldnames != fields:
        raise ValueError('Unexpected pension NAV columns')
    series = []
    differences = []
    for i, row in enumerate(records):
        d = date.fromisoformat(row['date'])
        if (d.year,d.month)!=(2024+(i+2)//12,(i+2)%12+1) or d.day<25 or None in row:
            raise ValueError('Check monthly NPS date')
        if not row['source'].startswith('https://npstrust.org.in/sites/default/files/scheme_retuen_pdf/'):
            raise ValueError('Unexpected NPS source')
        nav = [float(row[n]) for n in names]
        if not all(0<v<1000 for v in nav):
            raise ValueError('Invalid unit value')
        for j,name in enumerate(names):
            for n in [3,12]:
                if i>=n:
                    computed = 100*(nav[j]/series[-n]['nav'][j]-1)
                    differences.append(abs(computed-float(row[name+str(n)])))
                    if n==12 and i==12:
                        differences.append(abs(computed-tier['funds'][name]['E'][8]))
        series.append(dict(date=d.isoformat(),nav=nav,source=row['source']))
    if len(series)!=17 or len(differences)!=120 or not all(err<=.011 for err in differences):
        raise ValueError('Check NPS equity return windows')
    return dict(names=names,series=series,checks=len(differences),gap=max(differences),hash=NAV_HASH)


def build(root):
    a=(root/'nps-tier1.csv').read_bytes()
    b=(root/'annuity-illustration.csv').read_bytes()
    monthly.check(a,NPS)
    monthly.check(b,LIC)
    raw=(root/'nps-equity.csv').read_bytes()
    monthly.check(raw,NAV_HASH)
    tier=parse(a)
    return dict(tier=tier,annuity=annuities(b),equity=equity(raw,tier))
