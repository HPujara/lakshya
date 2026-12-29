# Lakshya

**How much could I have at 60, and how long would it last?**

Lakshya is an offline financial planning prototype for India. Start with a target or build a monthly investment mix without one. Follow the range of balances over time, see what happens when contributions pause and test how long retirement savings cover the bills.

[How it works](docs/methods.md) · [Model evaluation](docs/model-card.md) · [Monthly risk study](docs/monthly-study.md) · [Investment products](docs/products.md) · [Retirement calculations](docs/income.md) · [Data sources](data/README.md)

![Retirement income example with ₹1 crore at 60 and a curve showing the share of paths covering every payment through age 90](docs/screens/retirement.png)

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

**With Node.js 24**, run these 50 tests directly from a fresh checkout. They cover the inflation, fund sales, withdrawal and deduction calculations, check historical risk metrics and compare household budget transfers with an independent monthly ledger. No market files or package installation are needed for this subset.

```sh
node --test tests/costs.test.js tests/benefits.test.js tests/transfer.test.js tests/markets.test.js tests/household.test.js tests/deposit.test.js
```

**For the full application**, follow the [data card](data/README.md) to prepare the required annual reference and monthly CPI file and obtain permitted copies of the historical inputs. This repository contains source code and tests. Raw histories, generated series, the research database and the standalone HTML are excluded because redistribution rights have not been established.

With Python 3.12 and Node.js 24, run the following from the repository root after preparing the inputs. Windows users can also run `Build and test.cmd`.

```sh
python research/monthly.py
python research/prepare.py
python research/audit.py
node research/goal_validation.js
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

Version 3.0.0 is an offline educational prototype. Portfolio projections are pre-tax. Separate tax illustrations cover selected 2026–27 cases and a deposit interest scenario. They cannot determine a tax filing position. Product examples use illustrative rates and market proxies. Personal inputs stay in browser memory during a session. Downloaded reports and CSV files can contain private financial amounts.
