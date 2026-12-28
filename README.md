# Lakshya

**How much could I have at 60, and how long would it last?**

Lakshya is an offline financial planning prototype for India. Start with a target or build a monthly investment mix without one. Follow the range of balances over time, see what happens when contributions pause and test how long retirement savings cover the bills.

[How it works](docs/methods.md) · [Model evaluation](docs/model-card.md) · [Investment products](docs/products.md) · [Retirement calculations](docs/income.md) · [Data sources](data/README.md)

![Retirement income example with ₹1 crore at 60 and a curve showing the share of paths covering every payment through age 90](docs/screens/retirement.png)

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
| What do inflation, fees and tax change? | **Prices & tax** includes a separate equity fund sale illustration. EPF and deposit tools show interest and purchasing power. |
| How reliable are the estimates? | **Evidence** shows the historical tests, including cases where simpler methods performed better. |

## Try the code

**With Node.js 24**, run these 12 tests directly from a fresh checkout. They cover the inflation and equity sale calculations and compare household budget transfers with an independent monthly ledger. No market files or package installation are needed for this subset.

```sh
node --test tests/costs.test.js tests/transfer.test.js
```

**For the full application**, follow the [data card](data/README.md) to prepare the required annual reference and obtain permitted copies of the historical inputs. This repository contains source code and tests. Raw histories, generated series, the research database and the standalone HTML are excluded because redistribution rights have not been established.

With Python 3.12 and Node.js 24, run the following from the repository root after preparing the inputs. Windows users can also run `Build and test.cmd`.

```sh
python research/monthly.py
python research/prepare.py
node research/goal_validation.js
python -m unittest discover -s tests
node --test tests/*.test.js
python research/package_app.py
```

Open `index.html` after the build or use the generated `Lakshya.html` beside the repository. The built app runs offline. For browser checks, install Chrome and run `npm ci --ignore-scripts` followed by `npm run smoke`.

## Research notes

The engine samples consecutive blocks of historical returns. Within each block, months stay in order and paired assets move together. Reusing history creates scenarios but adds no new independent observations.

The [model comparison](docs/model-card.md) covers 105 paired cases across five allocations and three horizons. In the 60/40 example, consecutive historical windows had lower average distribution error at all three horizons. Block sampling gave wider ranges and covered more later balances at three and five years. The overlapping test periods limit what we can conclude.

The separate ridge regression experiment forecasts volatility. It does not determine the returns shown in the planners.

## Repository map

- [app](app/) holds the browser interface and calculation engines.
- [research](research/) verifies source files, prepares monthly histories, builds the local SQLite database and evaluates models.
- [tests](tests/) contains calculation, chronology, data and browser checks.
- [docs](docs/) explains assumptions, examples and limitations.

Version 0.7 is an educational research prototype. Portfolio projections are pre-tax. Product examples use illustrative rates and market proxies. Personal inputs stay in browser memory during a session. Exported CSV files can contain private financial amounts.
