# Lakshya model card · Goal distribution comparison

## Purpose

Estimate the range of hypothetical end balances and how often a portfolio reaches a fixed cash-flow hurdle. This experiment asks how well two historical methods would have described later outcomes. It cannot validate 15- or 20-year probabilities or rank investments for an individual.

## Data and design

- Use aligned monthly Nifty 50 gross total returns and SBI Gilt Fund Regular Growth NAV returns from 2008 to 2025. See the [data card](../data/README.md) for archive checks and four earlier NAV observations.
- Start with ₹1 lakh, add ₹5,000 at each month end, rebalance monthly, and test 0%, 30%, 60%, 90% and 100% equity. The remainder goes to the gilt example. Set extra fees, shocks, inflation and taxes to zero. The same payments earning a hypothetical effective 8% a year define the hurdle, rounded to the nearest rupee.
- At each origin use at least eight training years. Skip the next full year and evaluate over the following one, three or five years. For example, the first model uses 2008–2015, skips 2016 and evaluates starting in January 2017. Increase the origin by one year until there is insufficient history. No observation after December 2025 is used.
- **Blocks** sample contiguous two-year chunks with replacement, 4,000 paths and seed 420061, truncating the last chunk. The first year of each chunk cannot be the final training year. This affects one-year results in particular.
- **Windows** use all complete consecutive periods beginning in January in that same training history. With eight training years and a five-year horizon this gives four observations.

The research script calls the production portfolio engine for both methods and the subsequent realised value. The static app presents the saved output. It does not retrain on user input.

## Results for 60% equity and 40% gilt

| Years | Method | Starts | Disjoint outcomes | In middle 80% | Mean width | Mean CRPS | Brier |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | Blocks | 9 | 9 | 100% | ₹64,296 | ₹5,998 | 0.173 |
| 1 | Windows | 9 | 9 | 100% | ₹49,243 | ₹5,749 | 0.188 |
| 3 | Blocks | 7 | 3 | 100% | ₹1,58,701 | ₹16,458 | 0.150 |
| 3 | Windows | 7 | 3 | 57.1% | ₹47,272 | ₹14,771 | 0.130 |
| 5 | Blocks | 5 | 1 | 100% | ₹2,98,409 | ₹34,831 | 0.145 |
| 5 | Windows | 5 | 1 | 60% | ₹71,001 | ₹25,434 | 0.033 |

In this mix, consecutive windows had smaller average distribution error across the three horizons. Blocks had smaller one-year probability error and covered more later balances at three and five years. At three years the average block interval was more than three times as wide. High coverage alone does not establish a useful range. On the all-gilt five-year example, blocks had smaller distribution and probability errors. The evidence does not justify choosing a single universal winner.

## Score definitions

- Coverage counts observations inside the inclusive 10th to 90th percentile interval. Width is the difference between its endpoints.
- CRPS is the average absolute distance from each sample to the observation minus half the average absolute distance between all ordered pairs of samples. The implementation uses sorted ranks and a test checks a direct double sum.
- Brier loss is the squared difference between the estimated share of paths reaching the hurdle and the observed 0 or 1 outcome.
- Pinball loss at quantile q is q times the underprediction or (1 − q) times the overprediction. The CSV includes 10th, 50th and 90th percentile losses. The app averages the scores within each mix and horizon. Compare rupee errors within the same horizon.

## Limitations and safeguards

The same period and one surviving gilt fund were studied earlier. This is a retrospective evaluation. The omitted year prevents adjacent train and test windows but cannot create an untouched holdout. Outcomes overlap across start dates, horizons and portfolios. Only one disjoint five-year outcome can be selected in this design. The five mixes and 21 starts per mix form 105 paired cases, not 105 independent experiments. No significance claim is made. Changes in products, taxes and future market regimes are outside this test.

A regression test changes the omitted year and later data while checking that the earlier forecasts stay fixed. Additional tests verify paired targets and outcomes, exact source consistency and the saved summary. Rebuild with `node research/goal_validation.js` after preparing the data. Inspect `data/local/mix-benchmark.csv` or the Evidence export. Keep the underlying market data and generated outputs local until redistribution rights are resolved.