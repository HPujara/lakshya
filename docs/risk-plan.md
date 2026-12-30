# What changes if I limit risk?

Choose **My goal → Compare mixes**. Enter the percentage loss you want to test, the number of months covered by a separate reserve and the first monthly contribution you can afford. Use **Explain** to ask about deposits, equity, goal coverage or forecast error. The comparison leaves the original plan and exports unchanged.

## A worked comparison

Using the default plan with a 10% loss setting, six months of reserves and an ₹18,000 starting budget gives these results on the 2006–2025 history.

| Case | Equity at start | Initial monthly deposit | Paths meeting goal | 90th percentile drawdown |
| --- | ---: | ---: | ---: | ---: |
| Original | 60.0% | ₹13,000 | 1,927 of 4,000 | 38.1% |
| Risk model | 34.4% | ₹13,000 | 760 of 4,000 | 20.2% |
| Risk model with adjusted deposit | 34.4% | ₹17,316 | 3,400 of 4,000 | 20.2% |

Changing the mix reduced exposure and made the original deposit less effective in these scenarios. To reach 85% of the same paths, the original plan needs ₹17,108 per month initially. The model needs ₹208 more. The simulated loss can exceed the setting. This comparison excludes trading costs for changing weights, taxes, slippage and product restrictions.

## What is learned

[Training code](../research/risk.js) runs on every local build. It reads the same historical equity series as the goal simulator and records its input hash. The UI checks the hash before comparison. A build needs no market connection.

1. Five observations describe the previous 12 monthly percentage returns. They are the most recent absolute return, three- and twelve-month annualised root mean square (RMS) returns, and three- and twelve-month arithmetic means.
2. Standardised ridge regression with penalty 20 estimates the following three months' annualised RMS return. The target is the square root of 12 times the mean squared monthly return. This is a risk proxy, distinct from the realised volatility computed from daily data in the [monthly study](monthly-study.md). The forecast has a one-point floor. The final fit uses 226 complete targets.
3. Of 217 periods with a full subsequent year, the 20 nearest in standardised Euclidean distance supply the 90th percentile of subsequent 12-month equity drawdowns. This gives a conditional estimate of downside. It does not infer someone's personality from market data.
4. The [comparison](../app/ml-policy.js) scales the loss setting by the smaller of years divided by five and one, then by 0.5 plus half the smaller of reserve months divided by six and one. These are illustrative rules. The ratio of this adjusted setting to estimated downside (floored at one point) caps the equity share. Each month the simulation also caps equity by the ratio of the adjusted setting to the latest ridge estimate and by the original equity glide path. Remaining funds use the same fixed or gilt leg.
5. Initial conditions use the full history through December 2025 for every simulation. Subsequent months use only the preceding twelve simulated returns, including any shocks already experienced. The starting downside cap remains fixed. Forecast coefficients stay frozen within a simulation. The simulation can reuse training years, so it cannot establish investment performance out of sample.
6. The [engine](../app/engine.js) solves for the first deposit on each path and takes the requested coverage percentile, rounded up to whole rupees. This calculation is deterministic given the model weights. The affordable case caps that amount at the user's starting budget and reruns the paths. A step-up can exceed that starting budget later.

## How the model was checked

The last eight years supply forecast origins. For each origin we refit on the prefix, using only targets fully observed by then. Some windows overlap.

| Check | Result |
| --- | ---: |
| Three-month risk MAE across 94 windows | 6.03 percentage points |
| Trailing twelve-month RMS baseline MAE | 6.57 percentage points |
| Actual drawdown within the estimated 90th percentile across 85 windows | 85.9% |
| Most recent 12 absolute errors, mean | 5.51 points |
| Earlier absolute errors, mean | 6.11 points |

The drift check flags a recent mean error above 1.5 times the earlier mean or any latest input more than three training standard deviations from its mean. These are review heuristics. They do not establish that a forecast is safe. The windows overlap and the downside estimate missed its nominal coverage. There is no automatic trading or continuous monitoring.

## Generating explanations

[Plan Writer](../app/plan-writer.js) matches a question to four supported topics. The default generator learns conditional next-word frequencies from short, authored examples. It samples one word at a time using the previous two words and checks the required placeholders. This small trigram model can run with no downloaded weights. Its scope is narrower than a general chatbot.

If explicitly enabled and already available, the [browser Prompt API](https://developer.chrome.com/docs/ai/prompt-api) can compose a response from an allowed set of sentences using structured output. The browser receives the question and placeholders. The app supplies the numbers only after checking each returned sentence. Unsupported browsers, unavailable models or rejected output fall back to the local generator. The app issues no web requests. Never enter account identifiers. The assistant cannot execute transactions or change inputs.

## Reproduction

Run `node research/risk_demo.js` for a seeded synthetic illustration and `node --test tests/ml-plan.test.js` for data-free checks. The figures above require the permitted histories in the [data card](../data/README.md).

For the separate monthly volatility and ETF benchmarks, after a standard build, run `python research/compare_boosters.py` in an environment with XGBoost, LightGBM, CatBoost, scikit-learn, NumPy and SciPy. The script records library versions, checks date alignment, reproduces the standard scores and writes both reports to the ignored local data directory. Across 96 months in 2018–2025 the lowest MAE among 23 monthly forecasts was 3.8906 points for ARIMA(1,0,0). The three extra boosters scored 4.4501, 4.4714 and 4.4891 respectively. These are separate experiments and do not select the planner policy.
