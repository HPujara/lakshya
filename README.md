# Lakshya · How far could a mutual fund fall?

A daily-NAV research project for Indian mutual funds, with an offline financial planner and a local tool-calling assistant.

[Model card and results](docs/fund-risk.md) · [Feature pipeline](research/fund_panel.py) · [Training](research/train_funds.py) · [API](research/service.py) · [Setup](#try-the-code)

![Historical coverage of the nominal 90th percentile by evaluation period](app/coverage.svg)

**The main finding** is that a good recent score can hide severe crash risk. LightGBM covered 94.91% in the final test period, 80.93% over all four periods and just 21.66% of windows spanning the COVID shock. Historical category quantiles had lower pooled pinball loss. The estimates remain experimental.

| What was tested | Scope |
|---|---|
| Daily NAVs | 1,614,056 source observations from 565 equity, hybrid and debt schemes, including early endings |
| Forecast target | 90th percentile of maximum drawdown over the following 12 months |
| Evaluation | 41,389 later-period checks with a label embargo and four unseen fund houses |
| Models | LightGBM, CatBoost, temporal CNN, linear quantile, calibrated ridge and historical comparisons |
| Explanations | TreeSHAP contributions for 385 dated estimates |

### Three ways to explore

- **Fund risk** lets you inspect forecasts, category distributions, contribution breakdowns, pinball loss and coverage across stress periods.
- **Plan** compares goals against 4,000 historical paths. The other calculators and research pages remain under **More**.
- **Ask** handles retirement comparisons, savings goals, market shocks and fund-code questions. It uses the same calculation engine in offline mode and through an optional local FastAPI and Ollama service.

The [assistant benchmark](research/assistant_eval.js) contains 150 development questions. The [live model evaluation](research/eval_llm.py) is separate. No live LLM accuracy is claimed.

## Financial planning examples

**If I invest every month, how much could I have at 60, and how long would it last?**

Start with a goal or enter a mix of monthly investments. Lakshya replays 4,000 paths from Indian market history and shows what changes when you move a crash, miss a deposit or limit equity exposure.

[Run a demo](#try-the-model) · [Goal risk policy](docs/risk-plan.md) · [Goal distribution evaluation](docs/model-card.md) · [Sources](data/README.md)

## What does a lower-risk mix cost?

![On the same 4,000 paths at ₹13,000 monthly, the share meeting the goal fell from 48.2% to 19.0% as the 90th percentile drawdown fell from 38.1% to 20.2%.](app/compare.svg)

In the [worked example](docs/risk-plan.md), the model starts at **34.4% equity**. To meet the goal in 85% of paths, it needs **₹17,316** a month initially. The original mix needs **₹17,108**. Both results depend on the selected history and assumptions.

## Try the model

Run these commands from the repository root with Node.js 24. The demo trains on synthetic returns and needs no private data or packages. Its numbers differ from the historical example.

```sh
node research/risk_demo.js
node --test tests/ml-plan.test.js tests/unit-lab.test.js
```

| Inside the planner | What it does |
| --- | --- |
| [Risk estimation](research/risk.js) | Refits ridge regression and a nearest-neighbour downside estimate on each offline build. Checks forecast errors and input drift. |
| [Goal comparison](app/ml-policy.js) | Updates equity each simulated month and calculates the starting deposit within a user-set budget. |
| [Local explanations](app/plan-writer.js) | Generates short answers from verified figures using verified phrases or an optional installed browser model. |
| [Separate research](docs/monthly-study.md) | Compares volatility forecasts with simple baselines. [Optional boosters](docs/risk-plan.md#reproduction) extend the study to 23 forecasts. |

## How much of a balance can I actually use?

**Products → Compare fund histories** replays equal monthly deposits across [43 historical series](data/README.md#historical-unit-comparison). Compare the account balance with cash available after a fund's lock-in or exit load. Inspect the exact valuation dates, chart the difference and download the unit ledger.

In the example below, ₹5,000 went into each fund every month for 144 months, with no purchase fee. The final valuation was in March 2026.

| Illustrative fund | Final balance | Accessible before tax |
| --- | ---: | ---: |
| UTI Nifty 50 Index | ₹14,21,303 | ₹14,21,303 |
| Axis ELSS | ₹14,24,191 | ₹12,48,672 |

The balance difference was ₹2,888. The estimated accessible amounts differed by ₹1,72,631 because recent ELSS purchases were still locked. The replay applies a fixed set of illustrative terms to the full period.

**Check the model** under the comparison. On 14 other fund histories, 784 of 915 overlapping windows stayed inside the downside estimate. That 85.7% coverage fell short of the nominal 90%. The [data card](data/README.md#downside-check-on-other-funds) explains the timing and limitations.

**EPF** and **Fixed deposits** include historical credit and renewal examples. Compare a contribution pause or track cash left after each annual postal deposit renewal.

## Explore retirement income

[Calculation methods](docs/methods.md) · [Investment products](docs/products.md) · [Retirement calculations](docs/income.md)

![Retirement income example with ₹1 crore at 60 and a curve showing the share of paths covering every payment through age 90](docs/screens/retirement.png)

## Compare a household plan

- **Family** compares scheduled deposits with two strategies that respond to actual shortfalls across 4,000 paired paths. Test a declining equity target and a reserve for positive gains. Ask the offline assistant which goal had the largest gap. [Calculation details](docs/goal-budget.md#adaptive-deposits-and-gain-reserves).
- **Prices & tax → Combine holdings** illustrates ordinary income, staged sales, eligible prior losses and changes in tax. Copy a positive difference to the multi-goal budget as one March 2027 expense. [Eligibility and exclusions](docs/methods.md#combined-sales-and-ordinary-income).
- **Products → For myself** includes a [monthly pension unit replay](data/README.md#monthly-pension-units) for six managers, with an optional fee per payment.
- **Markets** includes [single bond pricing](docs/methods.md#single-bond), selected stress windows and an [ETF premium study](docs/etf-protocol.md). In 77 matched observations from January to November 2026, the zero-premium baseline had a mean absolute error of 38.26 basis points versus 41.37 for ridge regression. This short study is separate from the planner.

## How does a fund compare with its index?

**Markets → Index returns** compares six total return indices across complete years from 2006 to 2025. Choose a start and end year to inspect growth, annualised returns and down years.

**Products → NPS Tier I performance** compares ten financial years of reported equity, corporate and government securities returns across six pension managers. **Income → LIC annuity example** compares yearly payments and death benefits at the published ages and price. [Sources and assumptions](data/README.md#pension-illustrations).

**Products → PPF rate history** and **For a child → Sukanya rate history** replay ten financial years of rate changes and deposit timing. **EPF → Estimate EPF credits from pay** separates employee, employer and pension credits under the standard capped illustration. [Scope and rules](docs/income.md#payroll-and-small-savings-history).

**Prices & tax → Compare multiple sales** tracks one holding over up to 36 redemptions in the 2026–27 tax year. Each sale consumes the oldest remaining units. The CSV records the allocation by purchase and the change in estimated tax. [Scope and example](docs/methods.md#multiple-sales).

**Family → Plan up to ten goals** compares earliest-deadline funding with proportional funding under one household spending limit. Add salary changes, bonuses and expenses, inspect each month and download both plans. Use **Compare 4,000 paths** to test the affordable deposits against the same sampled market sequences. The separate two-goal simulation remains available. [Calculation and timing](docs/goal-budget.md).

**Evidence → Inspect market reference files** lists the 23 market inputs, their observation dates, rows beyond the cutoff and file fingerprints. An offline comparison tool flags revisions in candidate files. The optional DuckDB check compares six Parquet tables and four queries with SQLite. [Local audit commands](data/README.md#checking-storage-and-market-revisions).

**Markets → Declines and recoveries** follows each month-end fall until the holding regains its previous high. Compare the other assets on the same dates. **CPI revisions** shows the original and final combined inflation releases for 2025 as of a selected publication date. [Snapshot format](data/README.md#reference-snapshots-and-cpi-releases).

**Markets → Portfolio replay** compares scheduled rebalancing with keeping existing holdings. Both receive the same monthly contributions and yearly increases. Choose an equity index, bond reference, gold ETF, cost and date range. Inspect nominal and inflation-adjusted balances, monthly trades and drawdowns. [Calculation details](docs/portfolio-history.md).

**Markets → Bonds and gold** compares SBI Gilt Fund with five Nifty fixed-income indices or two gold ETFs with each other. Choose a window and export the monthly observations. [Benchmark sources](data/README.md#debt-and-gold-comparisons).

**Markets → Dollar expenses** compares a fixed USD bill in rupees with a budget based on the first monthly average. [Source and timing](data/README.md#listed-trusts-and-currency).

**Markets → Monthly replay** compares a starting sum and recurring contributions across six equity indices and the combined Nifty REITs & InvITs total return index from June 2023 to December 2025. Inspect each trading close alongside the RBI policy repo rate and export the balances. The rate provides historical context only. See [timing, coverage and checks](data/README.md#monthly-index-replay-and-policy-rates).

**Markets → Price vs NAV** follows seven ETFs at month end. Select a fund to compare its exchange close with the net asset value per unit, inspect the largest gap and export the underlying observations. Four funds also have a matching annual index series. See [sources, date ranges and unit adjustments](data/README.md#annual-index-totals-and-month-end-navs).

## Compare exchange-traded funds

Choose **Markets → Compare ETF prices** to compare two of seven funds on the same calendar months. The chart starts at ₹100 for both. Inspect annualised returns, volatility, drawdowns and correlation, or download the monthly values with their source hashes. The [coverage table](data/README.md#etf-closing-prices) explains which dates are usable. ETF closing prices exclude reinvested distributions. These comparisons are separate from the portfolio simulations.

## What would another ₹1,000 a month change?

Open **Explore → Compare two monthly mixes**. Try changing the trial equity deposit from ₹9,000 to ₹10,000. Both mixes use the same 4,000 sampled market paths. Move the age slider, view purchasing power, or ask “How much will I have at age 45?” in the offline assistant. The [savings dashboard](docs/dashboard.md) can save a private report with annual balances and assumptions.

The default annual step-up applies to both amounts. In this 35-year example the extra contributions total ₹10,83,844. With a zero step-up they total ₹4,20,000. The dashboard separates the deposit difference from the change in median balance.

## What if I retire earlier?

Open [**Scenarios**](docs/scenarios.md) to compare the same household under two timelines. Test a change in pay, a home purchase, a medical bill or extra retirement savings. See which goals still fit and whether retirement income covers every bill.

**Allocation** compares five ways to select a three-asset mix under your limits. **Stability** repeats the same examples across eight random streams. At 4,000 paths, retirement coverage varied by 2.65 percentage points across runs. Treat the displayed percentages as estimates.

## Can I afford both goals?

Open **Family → Monthly income, expenses & loan** to set pay, household costs, dependants, outstanding debt and a cash reserve. Try a few months without salary. The [household ledger](docs/methods.md#household-cash-flow) reports the first funding gap, any missed payments and the extra opening cash needed to protect the reserve. It replays both goals using the contributions you could actually make.

## Can a forecast anticipate a volatile month?

Open **Evidence** to compare 20 forecasts over the same 96 months, inspect losses and explore what changed a particular ridge forecast. In this retrospective test the lowest mean absolute error was 3.89 volatility points for ARIMA(1,0,0), versus 4.85 for repeating the previous month. The small neural networks trailed a simpler regression on the previous twelve readings. These results do not drive portfolio simulations. See the [methods, scores and limits](docs/monthly-study.md).

## From savings to spending

Choose **By age**, enter your investments and choose **Test retirement** beneath the projection. Each simulated balance carries over separately. The model uses cash accessible at the selected age, so locked PPF stays outside the retirement calculation. You can enter your monthly spending in today's rupees or retirement-year rupees.

In the example, age 25 to 60 at 6% inflation turns a ₹50,000 monthly budget today into a first retirement bill of about ₹3,84,304. Both amounts appear together. Retirement inflation applies only to later years. See the [timing and assumptions](docs/income.md).

## How much do I need to sell?

Open **Prices & tax → Fund sales**, choose an equity-oriented fund, specified debt fund or listed gold ETF, then select **I need cash after tax**. Enter purchases for a single holding in one demat account. The calculator sells oldest units first and shows what remains. Each sale, withdrawal and deduction illustration has its own CSV export.

In the listed gold ETF example, the first purchase cost ₹100 per unit. At a ₹150 sale price, a ₹14,000 cash target takes 98 whole units. Gross proceeds of ₹14,700 less estimated tax of ₹637 leave ₹14,063. See [rules, eligibility and worked examples](docs/methods.md#fund-sales).

## What if I need my deposit early?

**Family → Monthly income, expenses & loan** tracks up to six existing loans with separate payoff dates. Additional loans can reset their rate once. The same obligations enter the multi-goal budget and Life events. [Payment order and limits](docs/goal-budget.md#multiple-loans).

**Products → Fixed deposits → Recurring deposits** shows a monthly savings plan with quarterly interest, an optional interest reserve, inflation and a calendar of payments. An optional target solves for the minimum monthly amount. [Calculation and scope](docs/income.md#recurring-deposits).

Open **Products → Fixed deposits**. Set the opening date, term and up to three separate renewal rates. Select **Add withdrawal** to release part of the principal or close the deposit. Enter the rate for the time held and the penalty in percentage points from your bank's terms.

The [withdrawal comparison](docs/income.md#taking-cash-out) shows cash received, the balance still invested and the difference from leaving the deposit untouched. It uses quarter dates and pre-tax amounts. The CSV includes both paths and the dated payments.

## One experiment

Take ₹1 crore at age 60, with no pension or annuity. Invest 40% in the equity example and 60% in the gilt fund example, with a 0.5% annual fee. Increase spending by 5% each year. How often did savings pay **every monthly bill** for 30 years?

| Starting monthly spending | Share of 4,000 simulated paths that paid every bill |
|---|---:|
| ₹50,000 | 39.4% |
| ₹45,000 | 64.7% |

Both runs use the same sampled market histories. Lowering the initial budget by ₹5,000 changed the share by 25.3 percentage points. These are pre-tax scenarios from a limited historical sample. They do not establish future probabilities or a safe spending limit.

## Explore the tools

| Question | Where to look |
|---|---|
| What might my monthly investments grow to? | **By age** combines equity, gold, a gilt fund, fixed savings and PPF. Pin one mix and change another. |
| What monthly contribution would cover a goal? | **My goal** works backwards from the target. **Family** splits one budget across two deadlines. |
| Does the timing of a crash matter? | **Stress tests** replays 2008, 2013 or 2020 at different points. **Compare** holds the sampled paths fixed across alternatives. |
| How much can I access? | **Products** separates account value from cash at exit. **Test retirement** carries each NPS Tier I outcome into the income calculation. |
| What do inflation, fees and tax change? | **Prices & tax** covers fund sales, retirement withdrawals and contribution deductions. **Fixed deposits** compares reinvestment with quarterly payouts after illustrative tax. |
| How far did each holding fall? | **Markets** compares the growth of ₹100, drawdowns, recovery dates, risk ratios, correlations and rolling returns across the same historical months. Switch to **After inflation** for constant-price results from 2014. |
| How reliable are the estimates? | **Evidence** shows the historical tests, including cases where simpler methods performed better. |

## Try the code

**With Node.js 24**, run these data-free tests directly from a fresh checkout. They cover the inflation, fund sales, withdrawal and deduction calculations, check historical risk metrics and compare household budget transfers with an independent monthly ledger. No market files or package installation are needed for this subset.

```sh
node --test tests/costs.test.js tests/benefits.test.js tests/transfer.test.js tests/markets.test.js tests/household.test.js tests/deposit.test.js tests/fund-assistant.test.js
```

**For the full application**, follow the [data card](data/README.md) to prepare the annual equity references, monthly and annual index data, RBI policy changes and monthly CPI file and obtain permitted copies of the historical inputs. This repository contains source code and tests. Raw histories, generated series, the research database and the standalone HTML are excluded because redistribution rights have not been established.

Use Python 3.12 and Node.js 24. The first acquisition is a fixed historical snapshot. It needs network access or pre-staged files as described in the [daily NAV instructions](docs/fund-risk.md#reproduction). Windows users can run `Build and test.cmd` after installing the dependencies and acquiring the source histories.

```sh
python -m pip install -r requirements.txt
python research/fund_panel.py --acquire
python research/monthly.py
python research/prepare.py
python research/audit.py
node research/goal_validation.js
python research/train_funds.py
python -m unittest discover -s tests
node --test tests/*.test.js
python research/package_app.py
python research/manifest.py
```

Open `index.html` after the build or use the generated `Lakshya.html` beside the repository. The built app runs offline. For browser checks, install Chrome and run `npm ci --ignore-scripts` followed by `npm run smoke`.

A [local JSON interface](docs/local-api.md) runs paired savings comparisons using the browser engine. The build also writes a private release manifest.

## Research notes

The engine samples consecutive blocks of historical returns. Within each block, months stay in order and paired assets move together. Reusing history creates scenarios but adds no new independent observations.

The [model comparison](docs/model-card.md) covers 105 paired cases across five allocations and three horizons. In the 60/40 example, consecutive historical windows had lower average distribution error at all three horizons. Block sampling gave wider ranges and covered more later balances at three and five years. The overlapping test periods limit what we can conclude.

In 144 one-month volatility checks, ridge regression had lower absolute error than repeating last month in 74 months and lower average error in eight of twelve years. Open **Evidence** to compare ridge, a trailing mean and an exponentially weighted variance estimate (EWMA). Inspect the paired error ranges or export all four forecasts for each month. These experiments are separate from the returns used by the planners.

## Repository map

- [app](app/) holds the browser interface and calculation engines.
- [research](research/) verifies source files, prepares monthly histories, builds the local SQLite database and evaluates models.
- [tests](tests/) contains calculation, chronology, data and browser checks.
- [docs](docs/) explains assumptions, examples and limitations.

Version 5.0.0 is an educational prototype. Planning works offline. The optional AI service runs separately on loopback. Portfolio projections are pre-tax by default. Family also offers a configurable reserve on gains. Separate tax illustrations cover selected 2026–27 cases and a deposit interest scenario. They cannot determine a tax filing position. Product examples use illustrative rates and market proxies. Personal inputs stay in browser memory during a session. Downloaded reports and CSV files can contain private financial amounts.
