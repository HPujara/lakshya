# Running a savings comparison offline

The optional Node process reads one request from standard input, returns one JSON document and exits. The website calls the same function directly in the browser. Neither route opens a listening socket. A local process is enough for a single person comparing savings plans.

## Contract v1

Build the data files as described in the [README](../README.md). This PowerShell example replaces just the monthly equity amount for the trial.

```powershell
'{"version":1,"plan":{"age":25,"end":60,"eq":9000},"trial":{"eq":10000}}' | node research/review.js
```

Use synthetic examples on a command line. Shell history may retain commands. For personal data, pass an anonymous pipe from the calling process and handle stdout as private.

- Send one UTF-8 JSON object up to 16,384 bytes. Supply numeric version 1 and a plan object. An empty plan uses [By age defaults](../app/projection.js). The same file defines the accepted keys, types and bounds. Missing plan fields inherit those defaults. Include each key once. JSON parsing uses the last occurrence of a repeated key.
- Optionally override any of eq, gold, gilt, cash and ppf in the trial object. These are starting monthly whole rupees. Omitted values carry over from the plan. All dates, shocks, opening balances, fees, rates and historical draws are shared. No account identifiers, user IDs, custom data locations or executable expressions are accepted.
- Exit 0 returns version, meta (path count, seed, historical years, block size and total inflation in percent), resolved plan, mix, baseline, trial and delta. Each result includes the monthly total, asset summaries, end median accessible balance, PPF lock status, median gain, unpaid expense fraction and yearly bands including the opening age. Row fields y, age, paid, low, mid, high and today mean elapsed years, age, cumulative deposits including opening amounts, nominal percentiles 10, 50 and 90, and inflation-adjusted median. Asset shares and missed expense shares are fractions. Monetary fields are unrounded INR. Delta is trial minus baseline for each age, calculated before rounding. A difference of medians can differ from a median of paired differences.
- Exit 1 returns only an error field with invalid_json, invalid_request, request_too_large or service_unavailable. There is no retry, input echo or server log. The interface expects locally generated data. Missing assets require rebuilding. A result has no saved identifier.

## Data flow and release

```mermaid
flowchart LR
  A[Permitted local snapshots] --> B[Python preparation and audit]
  B --> C[Series and research bundles]
  C --> D[Browser in memory]
  C --> E[Optional Node process]
  D --> F[Shared comparison function]
  E --> F
  F --> G[Dashboard and local report]
  F --> H[JSON to caller]
```

The browser does not invoke the command-line process. The packaged file embeds the calculations and historical series. External reference links require an explicit visit. The app sends no questions or financial inputs to a model service. Downloads and printed copies are outside the app's control. Store them privately. Close the tab to discard in-memory comparisons.

Use the same permitted input files and versions of Python, Node and local dependencies when reproducing a release. Run the [build commands](../README.md), then the Chrome smoke tests. The final manifest step rebuilds the HTML in memory and compares the exact bytes. It checks version consistency and records the standalone SHA-256 plus LF-normalised source and generated bundle hashes in the ignored .tmp/release.json. Compare these with the saved local manifest. Keep generated bundles, the manifest, the packaged app, input snapshots and financial exports out of source releases.

## Technology choices

| Candidate | Decision for this workload |
|---|---|
| Python, pandas, NumPy, Polars | Retain the Python preparation scripts. NumPy is available in the optional columnar environment. The monthly tables fit in memory and the existing parsers already preserve date and source checks. Additional dataframe libraries would duplicate those transformations. |
| SQLite, Parquet, DuckDB, PostgreSQL | Keep local SQLite queries and optional verified Parquet exports. The current release needs neither another analytical execution engine nor shared concurrent writes. |
| scikit-learn, XGBoost, LightGBM, PyTorch, MLflow | This service replays historical observations with fixed seeds. It trains no models. The separate research experiments and their limitations are documented in the [study](monthly-study.md). No model registry is required to replay a savings request. |
| Node, FastAPI, Docker, GitHub Actions | The browser engine runs unchanged in Node. A Python web wrapper would add transport and a second runtime for every request. Packaging uses a local build and manifest. Remote jobs would need access to restricted financial histories for the full build. |
| Next.js and TypeScript | Retain plain JavaScript with checked runtime inputs and shared contract tests. The local file has no server rendering or compilation requirement. |
| D3 and Plotly | Each timeline has at most 61 annual rows. Native SVG, a keyboard range control and an equivalent table cover the plot and interactions without bundling another runtime. |

These are architecture decisions for a local prototype. They imply no comparative speed or accuracy claims.
