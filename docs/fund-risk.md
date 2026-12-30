# Lakshya v5 model card · Mutual fund drawdown

## Question and scope

At the end of a month, estimate the conditional 90th percentile of the largest peak-to-trough fall over the next 12 calendar months. Losses use a positive fraction. Start with the last observed NAV, track the running maximum through the horizon and take the maximum of one minus NAV divided by that running maximum. A 25% forecast can be exceeded. This statistic does not estimate probability of bankruptcy, investment suitability, rupee loss on a changing balance or a price floor.

The [risk screen](../app/fund-ui.js) is a research comparison. The planner does not trade, change holdings or substitute a scheme's historical drawdown for a person's risk tolerance. The versioned deployment fit includes completed labels through 30 November 2026. It supplies 385 November estimates, not live prices. Training and scoring stop at that cutoff.

## Data and sampling

[AMFI](https://www.amfiindia.com/net-asset-value/nav-download) provides historical files in windows of up to 90 days. This run used a [pinned, third-party AMFI-derived archive](https://github.com/paganwinter/mf-data/tree/740da5495a539206c3b59ff780fa1d1374fe9509/data). The source is not independently certified against every AMFI report. The [importer](../research/fund_panel.py) checks scheme identity, dates, counts and duplicate keys. It records per-scheme SHA-256 hashes and data counts with the SQLite panel.

The sample uses a deterministic hash order of growth-labelled plans across three broad categories. Exclusions include direct, institutional, dividend, bonus, reinvestment and segregated options matched by the name filter. It requires 520 source observations, a start before 2024 and an end in or after 2009. The selection includes 230 equity, 200 debt and 130 hybrid codes, with a 30% early-ending stratum in each. Five additional debt schemes enter as documented wind-down cases. This is a retrospective sample. The minimum history rule, name changes, repeated share classes, availability of the archive and the terminal status of each code can introduce selection bias. Results are weighted by available fund-months.

- [Franklin Templeton](https://www.franklintempletonindia.com/market-insights/winding-up-of-specific-schemes) documents winding up six debt schemes in April 2020. The panel includes five of their growth histories, truncated at 23 April. Cash distributions following winding up are excluded.
- [Sundaram](https://www.sundarammutual.com/auditreports_pdf/2022-2023/Equity_Funds/SUNDARAM_LARGE_AND_MID_CAP_FUND.pdf#page=13), [HDFC](https://files.hdfcfund.com/s3fs-public/2022-07/HDFC%20Long%20Term%20Advantage%20Fund%20-%20AR%202021-22.pdf#page=7) and [Edelweiss](https://portal.amfiindia.com/spages/sai47.pdf#page=16) supply three explicit merger checks. No predecessor history is spliced to a successor.
- 171 additional codes end early or lack recent data. Their cause is unverified. Missing terminal horizons remain unlabelled. This prevents encoding missing values as zero losses, but censoring can still understate risk. Backfilled archive categories can reflect later changes. The no-category ablation tests sensitivity to those flags.

Of 1,614,056 daily records, 1,603,040 remain after date and positive-value filters. A gap over 12 calendar days or a daily move below −45% or above +80% splits the usable history. These guards can remove genuine extreme losses as well as scale breaks. An origin needs 252 contiguous return observations and a last NAV within seven days of calendar month end. Outcomes require at least 200 future observations and a closing NAV within seven days of the horizon. The panel has 69,945 origins, 62,857 labels and 7,088 incomplete or interrupted outcomes.

## Models and evaluation

Features use information through the last observed NAV. They include annualised volatility and momentum over 21, 63, 126 and 252 sessions, downside deviation, current and trailing drawdown, sessions below peak, history length, worst daily return and two broad category indicators. The CNN additionally sees twelve successive 21-session returns. The LightGBM estimator uses quantile loss at 0.90, 150 trees, 16 leaves and seed 173. Native [LightGBM contributions](https://lightgbm.readthedocs.io/en/stable/pythonapi/lightgbm.Booster.html) explain raw scores using TreeSHAP. The build checks that contributions plus expected value reconstruct every displayed raw score. These are model associations.

Each fold trains once and freezes the model. The final training label must end strictly before the first month of the test period. Four fund houses selected by hashing their names stay out of all evaluation fits. Within the test periods the code compares both those houses and the full sample. All eligible houses can join the deployment refit. The separate ridge benchmark is refitted to this drawdown target, with a residual quantile from a chronologically later portion of its training data. It differs from the older quarterly RMS planner model.

| Test origins | Latest permissible label | Observations | LightGBM coverage |
|---|---|---:|---:|
| 2015–2017 | December 2014 | 10,221 | 73.51% |
| 2018–2020 | December 2017 | 10,906 | 60.61% |
| 2021–2022 | December 2020 | 7,511 | 96.82% |
| January 2023 – November 2025 | December 2022 | 12,751 | 94.91% |

Pinball loss is the mean of the larger of 0.9 times the error and −0.1 times the error, where error is observed loss minus prediction. Lower is better. Coverage counts observations at or below the estimated quantile. The score scale is fractional drawdown.

| Method | All coverage | All pinball | Final coverage | Final pinball |
|---|---:|---:|---:|---:|
| Category history | 95.63% | 0.015134 | 98.56% | 0.013400 |
| Fund history | 89.54% | 0.015684 | 97.80% | 0.012096 |
| Prior 252-session drawdown | 50.23% | 0.027477 | 49.31% | 0.020526 |
| Ridge plus residuals | 79.13% | 0.022256 | 82.68% | 0.007349 |
| Standardised 20 neighbours | 75.06% | 0.017689 | 90.46% | 0.009405 |
| Linear quantile | 87.07% | 0.017739 | 98.95% | 0.007661 |
| LightGBM | 80.93% | 0.016693 | 94.91% | 0.007672 |
| LightGBM without category | 80.78% | 0.017078 | 94.74% | 0.007469 |
| CatBoost | 85.47% | 0.015667 | 96.46% | 0.007725 |
| Temporal CNN | 86.64% | 0.016003 | 92.97% | 0.007844 |

**Interpretation.** Category history had the lowest pooled loss. Ridge had the lowest final-period loss. LightGBM improved on the category benchmark in the final slice. The 95% circular block interval for their paired pinball difference was −0.00698 to −0.00453 using 1,000 resamples of 12-month blocks. Only 35 final origin months are available. Market exposures and test windows overlap. This interval is descriptive.

Coverage on 2,092 unseen-house observations was 83.13%. For equity, debt and hybrid it was 76.37%, 87.10% and 78.13%. Horizons beginning before and ending at or after the selected stress months covered 53.64% for September–December 2018, 21.66% for February–April 2020 and 90.76% for January–June 2022. The low crash coverage rules out treating this estimate as protection against severe events.

### Scenario test

For each full year from 2018 to 2025, use only earlier Nifty history to generate 4,000 one-year paths. A two-state switching model uses a training-only absolute-return threshold, smoothed monthly transitions and state-conditional returns. A calendar-year block bootstrap supplies the control. Average CRPS for annual return improved from 0.07359 to 0.06555, while drawdown CRPS worsened from 0.03934 to 0.04329. Smaller is better. The bootstrap remains the active method. Eight years cannot validate long-horizon tail probabilities.

## Reproduction

Use Python 3.12, Node 24 and permitted local copies of the [planner sources](../data/README.md). Keep the source and model outputs private until redistribution rights are established. The full application uses the earlier monthly planner data in addition to daily NAVs.

```sh
python -m pip install -r requirements.txt
python research/fund_panel.py --acquire
python research/train_funds.py --mlflow
python -m unittest discover -s tests -p test_fund_risk.py
```

Run the monthly preparation first, as described in the README. The acquisition flag requests only the pinned archive. Existing validated downloads are reused. Without network access place the selected JSON histories in `data/local/v5/nav/CODE.json` and omit the flag. Run `python research/fund_panel.py` after any data changes. A complete build checks for the 565 schemes.

Each run records configuration, data fingerprint, source hashes, versions, fold predictions, the fitted LightGBM model and results under `data/local/v5/runs/`. The generated `data/funds.js` contains only the browser snapshot. The local run directory works without MLflow. To import the latest run later, use `python research/train_funds.py --sync-last`. The integration uses the [MLflow tracking client](https://www.mlflow.org/docs/latest/api_reference/_modules/mlflow/tracking/client.html) and a local SQLite backend. The SDK integration requires a separate installation. Do not expose the tracking store or private artifacts publicly.

### Optional CPU training container

The Docker build context is restricted to the training code, requirements and Dockerfile. Prepare the monthly file and the pinned daily JSON snapshot on the host first. Mount only the local data working directory at runtime. The run writes tracking data and model artifacts back to this directory. Use an isolated copy to avoid updating a production snapshot.

```sh
docker build -t lakshya-training .
docker run --rm --network none --mount "type=bind,source=$PWD/data,target=/workspace/data" lakshya-training
```

## Assistant and API

On Windows with Ollama installed, `Verify AI.cmd` imports the last run into MLflow and runs the 150-question live benchmark. It installs MLflow and downloads the configured model if missing. This step requires network access for missing packages or weights. It is optional for offline use. No user plans are sent to a remote model.

`python -m research.service` or `Start AI.cmd` serves the packaged app at `http://127.0.0.1:8765`. The service exposes GET /v1/metrics, GET /v1/funds/{code} and POST /v1/ask. The fund endpoint serves versioned predictions. It cannot train on supplied account data.

```json
{"question":"I am 24 and invest 15000 monthly. What if I retire at 50 instead of 60?","mode":"local"}
```

For model-assisted calls, install Ollama and a local instruction model, default `qwen2.5:3b`, then select the Ollama mode. Set `LAKSHYA_OLLAMA_MODEL` to another installed tag if necessary. The [structured output interface](https://docs.ollama.com/capabilities/structured-outputs) proposes a call with explicit arguments. The server checks the request before sending it through standard input to the same JavaScript engine used in the browser. The model selects an approved explanatory sentence. Only the engine supplies numeric facts. Unsupported requests ask for clarification. Each question is independent. Retirement comparisons estimate accumulated savings, without modelling later spending.

`node research/assistant_eval.js` checks the offline route. `python -m research.eval_llm` requires a live model and evaluates its raw and guarded calls separately. The 150 development questions contain templated variations, refusal checks and adversarial inputs. These tests are regression checks, not independent evidence of natural-language generalisation. The offline run scored 150 correct tools and argument sets, refused 15 of 15 restricted questions and emitted zero numeric tokens in explanations. The live model has no reported score. The API contract has been exercised in-process with simulated model responses.
