# Data card · snapshot 2026-12-28

## Coverage and attribution

The [NSE Indices historical portal](https://www.niftyindices.com/reports/historical-data) is the primary source to use for an official refresh. This local build uses two pinned, third-party archives of Nifty 50 INR **gross total-return** levels. They may have the same upstream origin. Agreement is a consistency check.

- [Archive A](https://github.com/Harshitha-282007/nifty50-volatility-forecasting/blob/1ad9549e45ad60222371db58465eedfde31b2813/data/raw/nifty50_tri.csv) supplies the named index, date and TotalReturnsIndex. The file covers June 1999 to 4 December 2026.
- [Archive B](https://github.com/stockpilot-hq/stockpilot-engine/blob/dd514aefa42a1a689ad374c63ae347a75ef77784/data/nifty50_tri.csv) supplies ISO dates and TRI. Extra December 2026 rows fall outside the common window.
- [NSE Indices 2026 Nifty 50 white paper, Exhibit 14](https://www.niftyindices.com/docs/default-source/indices/nifty-50/nifty-50-whitepaper_2026.pdf#page=15) supplies a separate annual reference. The INR column differs from the USD series and from the price index in the preceding exhibit.

All 6,824 common daily observations matched. The 2004 gross return derived from daily levels was 13.035% versus 12.5% in the extracted table. The 2005 comparison was 38.633% versus 39.3%. Both daily calculations agree with [Exhibit 14 of the 2025 paper](https://niftyindices.com/docs/default-source/indices/nifty-50/nifty-50-whitepaper_2025.pdf#page=12) at two decimals (13.04% and 38.63%). The [2026 exhibit](https://niftyindices.com/docs/default-source/indices/nifty-50/nifty-50-whitepaper_2026.pdf#page=15) gives different figures. No cause for the change is established. Both years remain excluded. The planning sample starts with the last close of December 2005 and uses 240 monthly returns from January 2006 through December 2025. All 20 years agree with the reference within 0.05 percentage points. No partial 2026 return enters the model.

## Rebuild

1. Keep data in the ignored `data/local` folder. On the original machine it already exists. From a fresh checkout, create the folder and transcribe the 23 printed INR observations for 2003 through 2025 from an authorised copy into `data/local/equity.csv`. Use headers `year,total_return_pct`, one decimal place, LF newlines, UTF-8 without BOM, no extra rows and no trailing newline. The expected SHA-256 is `323fe6ebd0bcd9ed1288a56cc7ffe144e10e267690ad6d7a3d9b96aa1454da1d`. If a source differs, reconcile before updating the reference or expected hash.
   Also prepare `data/local/cpi-monthly.csv` from the [MoSPI all-India general CPI release of 12 January 2026](https://www.mospi.gov.in/uploads/documents/CPI/Press/PR%20December%202025.pdf#page=10). Use the 2012 = 100 combined index in Annexure VI and the corresponding printed annual rates in Annexure VII. Enter `period,index,yoy_pct`, followed by January 2013 to December 2025 in order. Use YYYY-MM, one decimal for the index, two for the annual percentage and an empty final field in 2013 and April and May 2020. Save as UTF-8 with LF and one trailing newline. The expected fingerprint is in `research/prices.py`.
2. Run `python research/monthly.py`. It reads the pinned daily archives from disk or downloads missing copies and checks byte hashes. Original filenames, commit IDs, hashes and schema mappings live in that script. The local build was verified using files retrieved through the GitHub connector. A clean network download via Python was not exercised.
3. Run `python research/prepare.py`. It checks source identity, expected annual coverage, ordered unique dates, positive finite levels, large daily gaps and moves, month-end proximity and agreement. A month with fewer than 15 observations fails. This is not an exchange holiday calendar and may miss a trading day omitted in both sources. Any unexpected discrepancy stops the build.
4. Inspect `monthly.csv`, `validation.csv`, and `volatility.csv` under `data/local`. The browser bundle is `data/series.js`. Its fingerprint identifies the resulting monthly CSV. Rebuild the Desktop file separately after a change.

## By age · paired gold and equity observations

The pinned [GOLDBEES closing-price file](https://github.com/BennyThadikaran/eod2_data/blob/dfe18a43816c013189d6e472f8966eb73a69a5da/daily/goldbees.csv) supplies a single Indian gold ETF price proxy in INR. The [maintainer’s notes](https://github.com/BennyThadikaran/eod2_data/blob/dfe18a43816c013189d6e472f8966eb73a69a5da/README.md) describe split and bonus adjustments and exclusions. The series does not reinvest distributions. Use of this single surviving ETF introduces selection risk. Independent reconciliation against ETF NAVs remains open.

The build checks the pinned file hash, unique chronological observations, positive closes, gaps, daily moves and monthly counts. The last close of December 2007 anchors the first monthly return. All 217 month-end dates matched the equity dates. The resulting 216 paired percentage returns cover January 2008 through December 2025 and are written locally to `data/local/paired.csv`. The paired CSV hash is included in age exports. Running prepare.py downloads a missing copy of goldbees.csv from the pinned archive. This machine used the cached file, retrieved with the GitHub connector. The original 20-year equity sample remains in the goal planner.

## Gilt fund · January 2008 through December 2025

The managed debt example uses SBI Gilt Fund, Regular Plan, Growth. AMFI scheme code 101001 and growth ISIN INF200K01982 identify the selected series. It does not represent the entire bond market. The [December 2025 fund factsheet](https://www.sbimf.com/docs/default-source/scheme-factsheets/sbi-gilt-fund-factsheet-december-2025.pdf) confirms the final NAV of ₹66.3995 and the fund's government securities mandate.

The [main archive](https://github.com/paganwinter/mf-data/blob/740da5495a539206c3b59ff780fa1d1374fe9509/data/navs/101001.json) was checked against an [earlier CSV](https://github.com/priyanshusibu/Data-Science/blob/60db7558061369d0a9909acace12f7e5bb3f7b3a/API-SCRAPING-DATA/101001.csv) and a [second NAV history](https://github.com/techmuns/AmfiBeas/blob/6ad26a17217a76a60094977b0b00520ad5ca95c9/public/nav-history/2754.json). Four values absent from the earlier CSV were confirmed with archived AMFI reports for [September 2009](https://github.com/captn3m0/historical-mf-data/blob/af7c69e4edade2c0a9f31f0e85d70d996f830b21/data/2009/09/30.csv), [September 2010](https://github.com/captn3m0/historical-mf-data/blob/af7c69e4edade2c0a9f31f0e85d70d996f830b21/data/2010/09/30.csv), [September 2011](https://github.com/captn3m0/historical-mf-data/blob/af7c69e4edade2c0a9f31f0e85d70d996f830b21/data/2011/09/30.csv) and [March 2014](https://github.com/captn3m0/historical-mf-data/blob/af7c69e4edade2c0a9f31f0e85d70d996f830b21/data/2014/03/31.csv). The archives can share upstream records. Their agreement is a cross-check, not independent verification of every original valuation.

The importer takes the most recent observed NAV in the same month on or before the equity close, with a maximum lag of three calendar days. It never substitutes a later value. All 217 selected levels matched a reference including the December 2007 starting anchor. The resulting 216 monthly changes are pre-tax NAV returns. The four earlier valuations were used on 28 February 2015, 30 October 2016, 30 April 2018 and 30 October 2020. The date pairs and lags are visible in Evidence and in `data/local/gilt-monthly.csv`. NAV observations are treated as end-of-period valuations. Actual order cutoffs, settlement, exit loads, taxes and trading frictions are excluded.

`python research/prepare.py` reads local copies or downloads missing fund archives and checks their hashes. The local files were obtained through the GitHub connector. Network retrieval by the Python script was not tested. Run `node research/goal_validation.js` next to refresh the ignored validation bundle and `data/local/goal-validation.csv`.

The reference observations in `app/costs.js` are all-India General Combined CPI, base 2012=100. Each entry pairs the first reported year-on-year rate for December with the January release date and the original MoSPI bulletin. The ten readings span December 2016 through December 2025. See the [December 2025 release](https://www.mospi.gov.in/uploads/documents/CPI/Press/PR%20December%202025.pdf). The series is a separate historical comparison. The simulation uses the user's inflation assumption.

The same module records the applicable dates and official links for the isolated equity redemption example. No household records or individual bond quotes are imported. Fixed growth is an assumption.

## Data rights

No distribution rights have been established for the source data. Do not upload the local raw files, generated data bundle, derived data exports or standalone HTML to a public repository without resolving those rights.

## Audit a prepared snapshot

Run `python research/audit.py` for an offline check without refreshing any data. It compares the nine input hashes to pinned values, checks the twelve files against the SQLite ledger, inspects counts and dates and reconciles the market, CPI and feature tables against the local extracts. It prints a fingerprint of the sorted file inventory, including origins and distribution labels. The fingerprint identifies this inventory only. The database is opened read-only. The Evidence page displays file coverage and the two annual reference editions.

## Offline research database

The preparation step writes `data/local/research.sqlite` using Python's SQLite support. It replaces the previous database only after the new file passes the panel, browser-input, join and integrity checks. The ledger in `source_file` fingerprints nine local source snapshots and three clean extracts. The December readings and their source URLs are in `cpi_release`. No local market data is checked into version control.

```powershell
python research/query.py source_file
python research/query.py market --from 2008-01 --until 2008-12
python research/query.py training --from 2017-01 --until 2017-02
python research/query.py cpi_release
python research/query.py cpi_monthly --from 2020-03 --until 2020-06
```

The query tool opens the database read-only. Use YYYY-MM for months and YYYY-MM-DD for releases. The market table has 240 months of equity returns and 216 aligned months of gold ETF prices and gilt returns. The December 2007 NAV is an anchor only. Values earlier than each series remain empty. The database stores monthly returns in percentage points.

The features table compounds 1, 3 and 12 months of equity and 12 months of gold and gilt through the previous close. An incomplete history produces a null, never an imputed zero. Each CPI observation is a December rate with a January publication date, carried forward as the last available December reading. The training view appends the following month's observed equity return and volatility as labels. Never use the two next-month columns as predictors. These archives are snapshots. They do not establish the exact availability time of each historical NAV or correction.

### Retrospective prices and release dates

The separate `cpi_monthly` table keeps 156 levels and the vintage date of this release. All 142 printed annual percentage changes reconcile to the paired levels to two decimal places. The [MoSPI imputation note](https://www.mospi.gov.in/sites/default/files/press_release/CPI%20Technical%20Note%20on%20Imputation.pdf) explains the disruption in April and May 2020. Those months are flagged, and December 2025 remains provisional. This is a single vintage. It supplies historical deflators only. It never enters the forecasting data. For example, December 2018 is 2.11% in the later table and 2.19% in the earlier release used by the forecast features.

## Local Parquet snapshots

The optional columnar export uses PyArrow. With PyArrow available to Python, run `python research/columnar.py` after preparing and auditing the SQLite database. Run `python research/columnar.py --check` to require an existing snapshot without writing one. The optional tests use `python -m unittest discover -s tests -p test_columnar.py`. The interactive app does not load PyArrow.

Each directory under `data/local/parquet/` identifies the input inventory, PyArrow version, table schemas and logical records. Six Zstandard-compressed Parquet files preserve the source ledger, first December releases, retrospective monthly prices, market panel, lagged features and labelled training view. Dates remain ISO strings, missing values remain null, and numerical series use 64-bit precision. Each snapshot includes a JSON manifest of row counts and file hashes. Creation checks that the labels and CPI match the market and release tables, compares every Parquet column and row to SQLite, then rechecks the source before publishing the directory locally. Repeated runs verify an existing snapshot. Damaged files are never replaced silently.

The tested optional environment used PyArrow 26.0.1 and NumPy 2.5.5 with Python 3.12. The original machine keeps these packages in an ignored project-only directory. In PowerShell there, set `$env:PYTHONPATH=(Resolve-Path .tmp\vendor).Path` for the shell session before running the optional export and its tests. The checked SQLite database remains the reference. All snapshots remain local under the same restrictions as the input files.
