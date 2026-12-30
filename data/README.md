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

The pinned [GOLDBEES closing-price file](https://github.com/BennyThadikaran/eod2_data/blob/dfe18a43816c013189d6e472f8966eb73a69a5da/daily/goldbees.csv) supplies a single Indian gold ETF price proxy in INR. The [maintainer’s notes](https://github.com/BennyThadikaran/eod2_data/blob/dfe18a43816c013189d6e472f8966eb73a69a5da/README.md) describe split and bonus adjustments and exclusions. The series does not reinvest distributions. Use of this single surviving ETF introduces selection risk. A separate Markets comparison now checks GOLDBEES against same-date NAVs from December 2016.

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

## ETF closing prices

This separate Markets comparison uses seven daily closing-price files from the [pinned eod2 data snapshot](https://github.com/BennyThadikaran/eod2_data/tree/dfe18a43816c013189d6e472f8966eb73a69a5da/daily). The first local retrieval used GitHub file contents and checked the Git blob IDs for the six additions. The [loader](../research/etfs.py) checks SHA-256 for all seven. It reads ignored files in data/local, or fetches a missing file from the pinned revision when running research/prepare.py. Do not redistribute the downloads or generated data. No new redistribution rights were established.

| Exchange symbol | ETF exposure | Complete years used | Monthly changes |
|---|---|---|---:|
| NIFTYBEES | Nifty 50 | 2008–2025 | 216 |
| JUNIORBEES | Nifty Next 50 | 2008–2025 | 216 |
| HDFCSENSEX | BSE Sensex | 2019–2025 | 84 |
| MID150BEES | Nifty Midcap 150 | 2020–2025 | 72 |
| HDFCSML250 | Nifty Smallcap 250 | 2024–2025 | 24 |
| GOLDBEES | Gold | 2008–2025 | 216 |
| SILVERBEES | Silver | 2023–2025 | 36 |

Product identification references include [Nippon India’s ETF table](https://mf.nipponindiaim.com/FundsAndPerformance/Presentation/NipponIndia-ETF-Nifty-Next-50-Junior-BeES-Sep-2026.pdf#page=67), the [Silver ETF product page](https://etf.nipponindiaim.com/Funds/details/2025), [HDFC BSE Sensex ETF](https://www.hdfcfund.com/explore/mutual-funds/hdfc-bse-sensex-etf/regular) and [HDFC scheme summary](https://nsearchives.nseindia.com/trading_security/mf/pdf/HDFC_14102026121459_hdfcmutualfundcombineschemesummary.pdf#page=73). Use the symbol to identify the observed instrument. The series measure traded prices in INR. They do not incorporate reinvested distributions, spreads or investor trading costs. Their differences from fund NAVs and total-return indices may be material.

Coverage starts with the December preceding the first full year. We exclude sparse early Sensex ETF observations through January 2018 and require a full calendar year for inclusion. Each included month needs 15 observations and its last date must equal the Nifty calendar close. Within the retained window the loader rejects unordered or duplicate dates, gaps above eight days, non-positive or non-finite closes, daily moves above 20% in absolute value and unexpected exchange series. The review checks month-end alignment rather than every trading session. The model leaves 2026 out of the comparisons.

At each change of fund, the page selects the longest shared span. Narrow the dates to compare equal windows across pairs. Both series begin at ₹100 and use the same month labels. The table reports compound annual growth, annualised sample volatility, worst month-end drawdown and negative months. Correlation uses paired monthly percentage changes. The CSV carries both file fingerprints. These histories are separate from the core research database, forecasting study and default planners. A short span, trading gaps and the choice of surviving funds limit comparisons.

## Annual index totals and month-end NAVs

These two Markets views use separate historical inputs. They do not alter planner assumptions, forecast training data, SQLite tables or Parquet exports. Keep these files under the ignored data/local directory. Source access and redistribution rights are separate. No redistribution permission for the histories or generated bundles is assumed.

### Six annual total return series

Create index-annual.csv as UTF-8, LF line endings and one trailing newline. Use the header `year,nifty50,next50,nifty100,nifty500,mid150,small250`. Enter one full calendar year per row from 2006 through 2025. The values are percentages with two decimal places, without a percent sign. The SHA-256 of the local file is `7b1846c7960a86b44b65ee024318a8dd21881b6174d9eb9e9a1f4f2ec222b812`.

| Columns | Completed years | Publisher source |
|---|---|---|
| Nifty 50 and Nifty Next 50 | 2006–2023 | [NSE Indices, Nifty Next 50, exhibit 7](https://www.niftyindices.com/docs/default-source/indices/nifty-next-50/nifty-next-50-whitepaper_2017.pdf#page=7). The table includes a separate October 2024 year-to-date entry. Omit it. |
| Nifty 100, Nifty 500, Nifty Midcap 150, Nifty Smallcap 250 | 2006–2024 | [NSE Indices, Nifty 500, exhibit 10](https://www.niftyindices.com/docs/default-source/indices/nifty-500/nifty-500-whitepaper_2025.pdf#page=11). The exhibit prints Nifty 500 before Nifty 100. Exclude the September 2025 partial year. |
| Nifty 50 and Nifty Next 50 | 2024 | [December 2024 dashboard](https://www.niftyindices.com/Index_Dashboard/Index_Dashboard_DEC2024.pdf#page=1), one-year return column. |
| All six | 2025 | [December 2025 dashboard](https://www.niftyindices.com/Index_Dashboard/Index_Dashboard_DEC2025.pdf#page=1), one-year return column. |

The [reference builder](../research/references.py) checks the Nifty 50 column against compounded monthly returns to 0.005001 percentage points. All 20 matched. The six 2023 and 2024 entries also matched the [December 2023](https://www.niftyindices.com/Index_Dashboard/Index_Dashboard_DEC2023.pdf#page=1) and December 2024 dashboards at displayed precision. These publications share an index provider. Annual totals are rounded and can include retrospective index histories. We do not interpolate monthly returns from them. The index view compounds published annual growth factors, counts down years and reports the lowest calendar year within the chosen window. Annual losses can conceal larger declines inside the year.

### Seven ETF NAV comparisons

The build checks the scheme code, identifier supplied by the archive, row count, exact date and SHA-256 of each [pinned NAV file](https://github.com/paganwinter/mf-data/tree/740da5495a539206c3b59ff780fa1d1374fe9509/data/navs). Downloaded files have local names nav-CODE.json. Cross-checks use 96 records from [archived AMFI daily reports](https://github.com/captn3m0/historical-mf-data/tree/af7c69e4edade2c0a9f31f0e85d70d996f830b21/data). The first retrieval used the GitHub connector and verified complete NAV files by Git blob ID. A missing file can also be fetched by the build script when network access is available. Only existing pinned files were tested in the local build. The [AMFI historical portal](https://www.amfiindia.com/net-asset-value/nav-history) is a primary reference for further reconciliation.

| Symbol | Scheme code | Starting December | Month ends through Dec 2025 |
|---|---|---|---:|
| NIFTYBEES | 140084 | 2016 | 109 |
| JUNIORBEES | 140085 | 2016 | 109 |
| HDFCSENSEX | 135854 | 2018 | 85 |
| MID150BEES | 146271 | 2019 | 73 |
| HDFCSML250 | 151375 | 2023 | 25 |
| GOLDBEES | 140088 | 2016 | 109 |
| SILVERBEES | 149758 | 2022 | 37 |

Every one of the 547 closing prices has a NAV on the same date. The initial December anchors the first complete year. No earlier NAV fills a gap. For nav-spot.csv, use the dates listed in DATES in the builder. Keep matching scheme rows at or after the starting December in source order within each date, with LF and a final newline. The archive layout changes between the June and September 2025 checks. Match scheme, archive ISIN field, date and reported value before any split adjustment. The archive can use a current identifier for older rows. The spot-check file hash is `688b881b69b46398863d1176a1ec3ac56f41d8a4d5a5790c84fa610913f6e5e3`. All 96 checked values matched, including the largest absolute month-end price gap in each sample. The dates include deliberately selected extremes. Both archives can share upstream data. These checks do not establish independent coverage for every date.

### Unit changes and interpretation

The exchange series already reflects changes in unit size. The archived NAV history preserves reported unit amounts. Divide older NAVs by the product of all later split factors when comparing the same month end. The changes below identify the first **month end** on the new basis. Do not use this month-level rule for daily transactions.

- [NSE Clearing CMPT42889](https://nsearchives.nseindia.com/content/circulars/CMPT42889.pdf) records 10 new NIFTYBEES units and 100 new GOLDBEES units per old unit in December 2019.
- The Sensex ETF uses two factors of ten, in [February 2021](https://www.msei.in/SX-Content/Circulars/2021/February/Circular-10126.pdf) and [February 2024](https://nsearchives.nseindia.com/content/circulars/CML60421.pdf). Its earlier exchange symbol was HDFCSENETF.

The signed premium is 100 × (close ÷ comparable NAV − 1). A negative number means a discount. A gap beyond 10% stops this particular build for data review. It is a quality check, with no trading implication. The month-end gap differs from the annual NAV change minus an index return. The latter uses percentage points. Only four funds have matching index references here. Closing prices and NAVs exclude reinvested cash distributions, while total return indices include reinvested dividends. The difference cannot isolate the effects of fees, tracking or distribution policy.

## Monthly index replay and policy rates

The private 29 December 2026 build covers June 2023 through December 2025. The first contribution uses the May 2023 close. This is the contiguous window verified for all six indices. It gives 31 observations per index and 186 monthly returns overall. The earlier annual series remains separate.

### NSE Indices

Use the **Broad Market Indices** table on page 1 of each monthly dashboard. Examples include [June 2023](https://www.niftyindices.com/Index_Dashboard/Index_Dashboard_JUN2023.pdf#page=1), [April 2024](https://niftyindices.com/Index_Dashboard/Index_Dashboard_APR2024.pdf#page=1) and [December 2025](https://www.niftyindices.com/Index_Dashboard/Index_Dashboard_DEC2025.pdf#page=1). Replace the three-letter uppercase month and four-digit year in the PDF name. The replay table links to every dashboard. The report's as-of date can fall on a weekend. The actual trading dates come from the existing Nifty 50 series. Publication timestamps are unverified.

Prepare UTF-8 CSVs in `data/local/` with LF endings and a final newline. Store percentage figures to two decimals, with no percent sign. Use Nifty 50, Next 50, 100, 500, Midcap 150 and Smallcap 250 in that order.

- `index-monthly.csv` has header `dashboard,nifty50,next50,nifty100,nifty500,mid150,small250`. Record the ISO dashboard date and the six published **1M** total returns in chronological order.
- `index-windows.csv` has header `dashboard,months,nifty50,next50,nifty100,nifty500,mid150,small250`. In ascending date order, record **3M** with months 3 from August 2023, followed on each applicable date by **1 Yr** with months 12 from May 2024. This file serves only as a consistency check.

The builder compares all 31 Nifty 50 monthly observations with the existing level-based returns to within half a final decimal unit. For each of 174 quarterly and 120 trailing-year observations, it compounds the lower and upper monthly rounding limits and requires overlap with the published return's rounding interval. It also checks 12 calendar-year totals across 2024 and 2025. The figures come from related sources, so these checks can catch transcription errors but cannot establish independent accuracy.

### Reserve Bank of India

Use the monetary policy sections of the RBI's annual chronologies for [2022–23](https://www.rbi.org.in/Scripts/AnnualReportPublications.aspx?Id=1384) (30 May 2023), [2023–24](https://systemhealth.rbi.org.in/Scripts/AnnualReportPublications.aspx_Id%3D1413.html) (30 May 2024), [2024–25](https://www.rbi.org.in/Scripts/AnnualReportPublications.aspx?Id=1443) (29 May 2025) and [2025–26](https://rbi.org.in/scriptS/AnnualReportPublications.aspx?Id=1473) (29 May 2026).

For `repo-changes.csv` use `announcement,repo_pct`. Record the ISO announcement date and new annual policy repo rate to two decimals for changes from December 2022 through December 2025 in ascending order. Exclude decisions to hold the rate, other policy instruments and later announcements. The opening rate at the previous close and the rate at the current close determine the net change in basis points. A dashboard's calendar date cannot bring a later rate into an earlier close.

### Interpretation

The starting amount enters once. At each previous trading close, including the first, the replay adds the monthly contribution, then applies that month's rounded index total return to the entire balance. The closing value minus all contributions is the gain or loss. The policy rate has no role in this calculation. The result excludes charges, taxes and execution differences. Index returns cannot be traded directly. A rate decision and an index move in the same month do not establish causality.

The annual chronologies are retrospective. Neither this short sample nor its dates establish what an investor could have known in real time. The forecasting inputs are unchanged. SHA-256 pins for all three local files are in [research/references.py](../research/references.py). Redistribution rights remain unverified. Keep these sources, generated bundles, replay exports and packaged copies private.

## Debt and gold comparisons

The [NSE fixed income dashboards](https://www.niftyindices.com/Index_Dashboard_Fixed_Income/Index_Dashboard_FixedIncome_DEC2025.pdf) publish total returns, yield and modified duration separately. See the [calculation methodology](https://www.niftyindices.com/Methodology/Method_NIFTY_Fixed_Income_Indices.pdf#page=44) for interest, accrued amounts and changes in price. Use monthly reports from [June 2023](https://www.niftyindices.com/Index_Dashboard_Fixed_Income/Index_Dashboard_FixedIncome_JUN2023.pdf) to December 2025, replacing DEC2025 with the relevant uppercase month and year. The comparison links each report. Calendar labels can differ from exchange closes. Same-month comparisons do not guarantee identical intraday cutoffs. SBI Gilt Fund uses its regular growth NAV after expenses. The five indices are separate references with different holdings and durations.

Prepare `data/local/bond-dashboard.csv` with header `dashboard,series,yield_pct,modified_years,one,three,six,twelve`, UTF-8, LF including final newline. For each ISO report date in ascending order, take the All Duration G-Sec, Short Duration G-Sec, Long Duration G-Sec, Corporate Bond and 91 Day T-Bill rows, coded gov, short, long, corp and bill. Keep two decimals and the published sign. Use Yield, Mod D, 1 M, 3 M, 6 M and 1 Y, omitting percent symbols. All 375 complete trailing windows must reconcile within rounding bounds. The 31 fund months require actual NAV dates at both ends. These consistency checks do not supply independent proof of index calculations.

For gold, the [HDFC Gold ETF](https://www.hdfcfund.com/explore/mutual-funds/hdfc-gold-etf/regular) and GOLDBEES share a [pinned exchange archive](https://github.com/BennyThadikaran/eod2_data/blob/dfe18a43816c013189d6e472f8966eb73a69a5da/daily/hdfcgold.csv). Keep the unchanged file as `data/local/hdfcgold.csv`. The December 2010 closing prices anchor 180 months of price changes. Both are traded fund proxies and may diverge from bullion. See [benchmark builder](../research/benchmarks.py) for the two new source hashes. These data were checked on 29 December 2026. Redistribution and publication timestamps remain unverified. Keep raw snapshots and generated files private. Neither comparison alters the forecasts.

## Checking storage and market revisions

Run these checks from the project root after preparing the pinned inputs. They work locally. The optional storage comparison was exercised with Python 3.12, PyArrow 26.0.1 and DuckDB 2.0.1. If those packages are installed in the project's private `.tmp/vendor` folder, set `$env:PYTHONPATH=(Resolve-Path .tmp\vendor).Path` in PowerShell. The Windows build script detects that private installation. Other environments can use their own Python environment and the commands below.

```sh
python research/audit.py
python research/columnar.py
python research/columnar.py --check
python research/reconcile.py
```

The columnar export creates a versioned snapshot. The last two commands require an existing snapshot. The comparison opens SQLite read-only and creates an in-memory DuckDB session over verified local Parquet files. Extension auto-install and autoload are disabled. It compares all ordered values, column names and counts for six tables. PyArrow verifies the stored types. Four additional SQL checks cover annual market coverage, the monthly CPI overlap, a reconstruction of forecast labels and the most recent December CPI release available at each forecast date. The training view must also match the reconstructed join. A pass cannot establish the publication date of a historical market file.

### Reviewing a new source file

```sh
python research/refresh.py
python research/refresh.py --compare data/local/candidates
```

The first command checks 21 approved files against their hashes and reports their raw date ranges. The 12-file inventory in SQLite has a different scope. The two inventories share GOLDBEES. Neither inventory should be summed to estimate unique market dates.

For the second command put one or more replacement files under their original names in a separate candidate folder. Only the files present in that folder are compared. Keep the report outside the candidate folder. The baseline is read-only. The tool never updates source pins or accepts revisions. An exit status of 0 means byte-identical files, 1 means review required and 2 means an invalid input or unavailable baseline.

The report identifies additions, removals and revisions by calendar date and series, including changes through the December 2025 cutoff. Annual keys use 31 December. The cutoff count is a review boundary and does not imply that every earlier record enters a calculation. The comparison projects ETF closing prices and series, scheme NAVs, spot-check NAVs, index observations and rate changes. Metadata edits, other exchange columns, row order and formatting can change a file hash even when those fields agree. Such differences still require review. The tool checks structure and identity but cannot certify a proposed replacement. Reconcile the source, effective date, rights, coverage, splits and overlapping observations before adopting a new snapshot.

The Evidence view reports what was checked **when the app was built**. It does not read files from the device when the standalone HTML opens.

## Reference snapshots and CPI releases

The build writes a separate SQLite database below `data/local/vintages/<id>/`. The ID hashes a schema version, input hashes and ordered logical rows. A new input version gets its own directory after verification. Existing versions are read back without updates. The 23 approved market files supply 71,255 numeric or text values keyed by file, observation date, series and field. The CPI release log adds a separate table. Neither enters the forecast database.

Run `python research/vintages.py --check` to verify the current snapshot without creating it. Use `python research/vintages.py --diff OLD NEW` with two full snapshot IDs for a JSON comparison. Changes include added and removed observations and old and new values. The tool compares locally approved snapshots. The earlier refresh tool remains the review step for proposed replacements.

The private `cpi-vintages.csv` file has 24 rows in month order, provisional then final, with header `period,stage,released,level,yoy_pct,source`. Use UTF-8 with LF and a trailing newline, ISO month and date, one decimal for the combined index and two for annual inflation. Take CPI General, Combined, base 2012 from the first and subsequent national releases. The source column contains the individual PDF link. Examples include [January](https://mospi.gov.in/uploads/documents/CPI/Press/PR%20January%202025.pdf#page=3), [February](https://mospi.gov.in/uploads/documents/CPI/Press/PR%20February%202025.pdf#page=3), [November](https://mospi.gov.in/uploads/release_calendar/1765536182952_Press_Release_CPI_November_2025.pdf#page=3), [December](https://www.mospi.gov.in/uploads/documents/CPI/Press/PR%20December%202025.pdf#page=3) and the [December final table on the original base](https://mospi.gov.in/uploads/documents/productKpiIcon/1770896304774-Press%20Relase%20of%20CPI%20for%20Jan26.pdf#page=5). Exclude the new 2024-base index from the last release. Publication date filters are inclusive by day. The first and final combined annual rates differed in January, July and September. The original frozen CPI snapshot remains unchanged for reproducibility. Input hashes and checks are in [vintages.py](../research/vintages.py). Private analysis only, redistribution unverified.

The Markets decline comparison uses non-overlapping month-end intervals. Each starts at the latest high, bottoms at its lowest close before recovery and ends at the first close reaching the prior high. A fall still open at the cutoff has a lower bound on duration. Comparisons use the selected holding’s dates for all four holdings. A new start date discards earlier highs. The analysis cannot measure intramonth extremes.

## Pension illustrations

The two UTF-8 CSV inputs in data/local are private reference transcriptions. The build checks their exact SHA-256 values in [pensions.py](../research/pensions.py). We have not established redistribution rights. These examples do not enter training, the monthly series or the forecasts.

- nps-tier1.csv uses the [NPS Trust Annual Report 2025–26](https://npstrust.org.in/sites/default/files/annual-reports-document/Final_NPS_Annual_Report_2025-26.pdf#page=74), tables 6.3, 6.5 and 6.7, parts (a) and (b), for Tier I schemes E, C and G. Each scheme has rows for HDFC, ICICI, Kotak, LIC, SBI and UTI. After scheme and manager come fy2016 through fy2025 (April start year) and check1, check3, check5, check7 and check10. All figures are percentages. The parser compares each final year directly and compounds the trailing years against the published annualised rates through March 2026. Across 90 checks, the largest difference is under 0.014 percentage points. A gap over 0.02 points in a multi-year comparison stops the build. Only managers with complete ten-year records enter the comparison, which introduces selection bias.
- The opening balance and each April contribution receive the weighted annual return with weights reset at the start of each financial year. The annualised figure compounds the mix returns independently of contributions. These hypothetical weights exclude subscriber charges, trading constraints and eligibility rules. There are no synthetic monthly NAVs.
- annuity-illustration.csv contains option and annual for A through J from section 8 of the [LIC Jeevan Akshay VII brochure, UIN 512N337V07](https://originlic.licindia.in/documents/20121/1319704/LIC_Jeevan%2BAkshay%2BVII_Sales%2BBrochure_4%2Binch%2Bx%2B9%2Binch_Eng%2B_20082025.pdf/a60cff7b-f584-69bb-0b6e-0e5fe4b351a0?t=1755707362869#page=9). The example fixes a ₹10 lakh purchase excluding tax, ages 60 and 55, and yearly payments in arrears. A death follows the stated number of completed years. B–E continue to the guaranteed term. G adds 3% of the initial payment each year. H pays half and I and J pay the full amount during the second life’s surviving years. F returns the price on death and J does so on the last death. The summary includes that lump sum once, separately from the yearly income ledger. Totals are nominal and undiscounted. This is a fixed illustration without live pricing, surrender, taxes or alternative payout elections.

## Listed trusts and currency

- nifty-trusts.csv contains the Nifty REITs & InvITs row from 31 monthly NSE Indices dashboards. The fields are dashboard, one, three and twelve, in percentage points for the stated return periods. See [June 2023](https://www.niftyindices.com/Index_Dashboard/Index_Dashboard_JUN2023.pdf) and [December 2025](https://www.niftyindices.com/Index_Dashboard/Index_Dashboard_DEC2025.pdf#page=2). The replay links to each issue. We match dates to the equity panel and verify the 29 three-month and 20 twelve-month returns with complete overlap, allowing the published 0.01 percentage point rounding for each observation. This is a combined total return benchmark. It does not isolate individual holdings, cash distributions or the two trust categories. Only Monthly replay includes it. The six annual equity series keep their original coverage.
- fx-inr.csv contains period and inr_per_usd for 241 months from December 2005 through December 2025. [Federal Reserve Board H.10, via FRED EXINUS](https://fred.stlouisfed.org/series/EXINUS) reports monthly averages of available daily rates in rupees per US dollar. The first day is a month label. The first month's average forms the fixed budget retrospectively. Every selected month contributes one identical USD expense multiplied by that month's average. The calculations retain unrounded values until display. This excludes conversion charges, bank spreads and tax.
- These two pinned local reference files enter the snapshot and revision audit. Neither enters the forecasting tables. Redistribution rights have not been established.

## Monthly pension units

The local nps-equity.csv transcribes the [NPS Trust monthly scheme reports](https://npstrust.org.in/archive/scheme-return?page=0) for Scheme E Tier I. The 17 report dates run from [March 2024](https://npstrust.org.in/sites/default/files/scheme_retuen_pdf/Scheme_E-Tier_I_3.pdf) to [July 2025](https://npstrust.org.in/sites/default/files/scheme_retuen_pdf/Scheme-E_Tier_I_3.pdf). Each row contains the printed date, report URL and triples of NAV, three-month percent and twelve-month percent for SBI, LIC, UTI, ICICI, Kotak and HDFC. The NAVs for SBI and LIC can appear in a different order in PDF text extraction. The cross-check uses the managers’ trailing returns and the annual report. All 84 quarterly and 30 annual comparisons with full overlap plus six FY 2024–25 comparisons agree within 0.006 percentage points. The build also checks the source hash. The [August report](https://npstrust.org.in/sites/default/files/scheme_retuen_pdf/Scheme_E_Tier1.pdf) requires separate comparison dates. See [the dated cross-check](#evidence-and-limits). No bridging or inferred values are used.

The replay buys fractional units at the first 16 reported values, after deducting a fixed fee per payment. It values all units at the final observation. This is a continuing-manager sample with selection bias. It cannot establish complete coverage of closed or merged schemes. Report dates may differ from trading dates. It stays outside model training. The [NPS Trust copyright policy](https://npstrust.org.in/copyright-policy) requires accuracy, context and acknowledgement and excludes third-party material. The project keeps the actual transcriptions private.

## ETF premium evaluation

[Protocol](../docs/etf-protocol.md) was recorded before scoring. The price and NAV archives already used above contain later dates. The study reads January to November 2026 separately and excludes incomplete December. Each of 77 matched observations uses the last archived exchange close and same-day NAV. The market inputs used for historical sampling are unchanged. [Premium calculations](../research/premium.py) use only historical lag values. The three-month blocks preserve cross-fund dependence. The ridge minus zero MAE interval includes zero. No model is used to issue a trading signal.

## Candidate intake

The Windows build runs `python research/intake.py` before preparing the approved inputs. Place copies of replacement files with existing reference names in data/local/incoming. Each file must be at most 50 MB. The process checks the existing schema and instrument identity, compares revisions, and highlights gaps above eight days and absolute changes above 20% for daily closes and NAVs. Large changes can reflect splits or other legitimate events. Inspect source terms and corporate actions before deciding how to handle an observation.

The process records the files and a review.json in data/local/candidates under a hash of the report. Repeated input verifies the existing copy. Unexpected content, links, invalid schemas or edits to the archived candidate stop intake. No candidate replaces the approved baseline or enters forecasting automatically. An empty or absent incoming directory leaves the existing workflow intact.

## Historical unit comparison

**Products → For myself → Compare fund histories** covers 33 NPS Tier I histories (E, C and G for 11 managers), three direct growth mutual funds and seven ETFs. The local archive contains 4,441 dated NAVs. Select two series, a common range and a monthly contribution. A CSV export includes transaction dates, unit counts and remaining restrictions. The browser uses the last observed NAV within each calendar month. Matched months can have different dates. Neither these histories nor the annual report values are inputs to the main goal model.

### Reproducing the local snapshot

Keep licensed copies under `data/local`. Redistribution rights are unverified. Archive commit dates do not establish when the data were available historically.

1. Download the 33 `SM*.json` histories listed by `CODES` in [unit_history.py](../research/unit_history.py) from the [NPSNAV data archive](https://github.com/rishikeshsreehari/npsnav/tree/d5a8ded069b2680c6a741cac1324fa04fe3a8e14/data). Use only those codes. The source describes its upstream as Protean. The code mapping preserves the original manager, scheme and Tier I identity.
2. From the [pinned fund archive](https://github.com/paganwinter/mf-data/tree/740da5495a539206c3b59ff780fa1d1374fe9509/data/navs), obtain 120503.json, 120716.json and 122639.json. Their growth identifiers are checked. Place all 36 JSON files in `data/local/unit-sources/` under their original names. The seven earlier ETF NAV inputs remain in their original locations.
3. Run `python research/unit_history.py` to create `unit-history.csv`. The normal build also validates any supplied daily files. It can use the checksum-verified CSV alone. The extract covers March 2014 to March 2026 where available, plus the reported 29 August 2024 anniversary for pension funds. The extra observation is for checks only.
4. Create `august-check.csv` as UTF-8 with LF endings, a final newline and header `code,nav,quarter,year,may29`. For the ten reporting equity managers in ascending code order, use the [NPS Trust August report](https://npstrust.org.in/sites/default/files/scheme_retuen_pdf/Scheme_E_Tier1.pdf) for the 29 August 2025 NAV and three- and twelve-month percentage figures. Omit percentage signs and insignificant trailing zeroes. Use the 29 May 2025 NAV string from the same NPSNAV archive for the final field. The importer checks the file hash.
5. Build normally. Under `data/local/units/<digest>/` SQLite stores dated observations. With PyArrow the same rows are checked against Parquet. With DuckDB installed alongside PyArrow its query result must also agree. The digest identifies the monthly records. Rebuilds check earlier files without replacing a mismatched archive.

### Evidence and limits

All 102 NAVs in the shorter NPS panel matched by exact date. The August 2025 annual figures agree with 29 August 2024 for all ten managers. The quarterly figures match either 29 May (six managers) or 30 May (four) after allowing for the precision of the published NAVs and percentages. These are matching dates, not a claim about the reporting process. Monthly replay uses only one closing observation per month.

Of 180 fiscal-year comparisons, 25 Scheme C gaps exceed 0.011 percentage points. The maximum absolute gap is 0.0287 points. Both figures are available under the comparison. The [2025–26 annual report](https://npstrust.org.in/sites/default/files/annual-reports-document/Final_NPS_Annual_Report_2025-26.pdf#page=137) describes Max Life's cessation and transfer to UTI. Max Life's partial final month is excluded. The series end separately because successor units are not interchangeable. Fund selection can still introduce survivorship bias. ETF comparisons start after the last missing month or NAV ratio outside 0.5 to 2. This avoids known scale breaks but cannot identify every corporate action. ETF values are hypothetical fractional units at NAV, excluding exchange trading costs.

The [comparison engine](../app/unit-lab.js) charges the assumed fixed fee on each deposit, buys units at the observed NAV and leaves the final date for valuation. The charts show balances. Annualised growth, population volatility scaled by the square root of twelve, worst month, peak-to-trough decline, time below peak and Pearson correlation use monthly NAV changes. Correlation is undefined for constant returns. A decline still open at the last date counts through that month.

For illustrative full liquidation, apply one rule set throughout the history. [Axis ELSS](https://www.axismf.com/1/5/85/88/227/275/AxisELSSTaxSaverFund-SID.pdf#page=9) tests the three-year lock separately for each allotment. The [December 2025 PPFAS factsheet](https://amc.ppfas.com/downloads/digital-factsheet/2025/december-2025/index.php) supplies the free fraction and the two fee bands. The [UTI index fund factsheet](https://www.utimf.com/static/digitalfactsheet/august2026/Index-fund/UTI-NIFTY-50-INDEX-FUND.html) supplies the zero-load illustration. This is not a historical reconstruction of charges. All values are before tax. No cash estimate is made for NPS or ETF accounts.

### Downside check on other funds

The [cross-fund test](../research/risk.js) uses trailing fund observations to query a library of Nifty periods ending before the valuation month. Each training example requires a complete future year by that cutoff. The estimator uses the 90th percentile of drawdowns among its 20 nearest neighbours. The observed drawdown fell within the estimate in 784 of 915 windows (85.7%). The 14 series cover 11 equity pension managers and three mutual funds. The observations overlap and share Indian market exposures. Rates across series are pooled by window count. Coverage falls below the nominal target. Download all windows from the source checks under the comparison.

### Historical account rates

**Products → EPF → Historical rates** uses the [EPFO history](https://www.epfindia.nic.in/site_docs/PDFs/MiscPDFs/InterestRate_OnPFAccumulationsSince1952.pdf#page=2) and [EPFO training institute journal](https://pdunass.epfo.gov.in/wp-content/uploads/pdunass-documents/research/journal/indian-journal-of-social-security-vol-1-2026.pdf#page=120). The illustration covers 2016–17 through 2024–25. Opening balances earn interest, deposits enter at month end, and annual credit rounds to whole rupees. Only the initial contribution pause differs between runs. The difference includes missed deposits and interest. Inputs are actual account credits, excluding EPS.

**Products → Fixed deposits → Historical rates** uses April opening quotes from the [National Savings Institute time deposit history](https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=185) for 2016–2025. The [one-year scheme terms](https://www.nsiindia.gov.in/writereaddata/SchemeRules/TimeDepositSchemeRule.pdf) inform the illustrative quarterly compounding and whole-hundred reinvestment convention. Uninvested rupees are tracked separately without interest. These are postal time deposits, distinct from bank deposit examples.
