# Can next month’s volatility be anticipated?

Open **Evidence** in the offline build. Forecasts compares 20 alternatives. Explain ridge recomputes the effect of a change in prior volatility. Loss risk and Diagnostics describe the underlying monthly series. The research CSV contains one row per test month. These tests are separate from goal and retirement projections.

## Design and data

The [study design](study-design.md) was recorded before scoring this comparison. Earlier research has used this archive. There is no untouched confirmation sample. The [local database](../data/README.md) supplies 216 aligned monthly observations for equity, a gold ETF and a gilt fund. We start in January 2008 and end in December 2025. The target is the annualised root mean square of daily equity log returns within the next month, in percentage points using 252 trading sessions.

The first 12 months initialise predictors. Training labels run from January 2009 to the previous December. Forecasts span January 2018 to December 2025, giving 96 results. All fitted parameters and training scales are fixed for each calendar year. Input windows and filtered states update after each close. Refit dates give 108 to 192 earlier labelled months. The initial history includes the financial crisis, which can affect later estimates. Archived NAV corrections and common source dependencies can also affect the results.

The 14 inputs in CSV order are the previous month's log volatility, the three- and twelve-month means of log volatility, equity percentage returns over one, three and twelve months, current equity drawdown from the trailing twelve-month peak including opening value, twelve-month gold and gilt returns, two twelve-month correlations with equity, the count of assets with a positive latest return, the last available first-release December CPI rate and its availability indicator. Missing CPI is stored as zero with the flag off. This indicator may encode calendar time. The positive count covers just the three assets. A gilt return is a market proxy and provides no policy rate. Valuations, broad constituent histories and revised monthly consumer prices are excluded.

## Candidate models

- The reference repeats the previous reading. Another baseline averages twelve readings. ARIMA(1,0,0) fits a one-lag autoregression with an intercept on log volatility. VAR(1) uses its volatility equation with lagged log volatility and equity return. OLS equation-by-equation gives the same fitted forecasts as a joint VAR with identical regressors.
- GARCH, GJR-GARCH and EGARCH use zero-mean monthly equity returns. A finite parameter grid minimises a Gaussian quasi-likelihood objective with the unconditional variance anchored to historical mean squares. The fit sample ends in November of the previous year. Filtering uses returns through the latest close and annualises by multiplying conditional variance by 12. These proxies target a different notion of volatility from realised daily variation. The two-state Gaussian HMM fits log volatility by 18 expectation-maximisation passes and forecasts with forward probabilities.
- Linear regression, ridge and Lasso use training-only scales. Ridge chooses a penalty from 1, 10, 100 or 500 by average original-scale absolute error across the last two training years, fitting each validation year on earlier years. Lasso uses 90 coordinate passes with a fixed 0.025 threshold. Lag ridge uses all twelve prior log readings with penalty 10. All log-scale point estimates are exponentiated without a mean correction.
- The random forest averages 48 bootstrap regression trees with depth limited to four and four random inputs per split. Boosting adds 30 depth-two residual trees at a learning rate of 0.06. Both require eight observations per leaf. These compact implementations run locally in Node. XGBoost, LightGBM and CatBoost were unavailable in the local environment and have no scores. The boosted-tree result is for the local residual-tree implementation only.
- The neural models use one gated recurrent unit, one LSTM cell or a single three-step causal convolution with weighted pooling. Each learns a scalar readout. All weights are trained by full-batch Adam for 32 epochs at 0.04 on standardised log readings. Seeds 17, 43 and 89 give three fits per model. We average original-scale predictions and separately retrain after replacing the first eleven inputs with the training mean. The first fit contains only nine disjoint years. These are small capacity experiments. A Temporal Fusion Transformer fails the predeclared data screen.
- Logistic regression estimates the event that annualised volatility exceeds 20%. Compare Brier error with the prior training frequency and inspect bucket sizes. A 48-tree isolation forest and one-unit linear autoencoder provide diagnostic scores only. The latter uses the leading training direction of centred twelve-step sequences. Neither changes the observations retained.

## What happened

| Method | Mean absolute error, volatility points |
|---|---:|
| ARIMA(1,0,0) | 3.89 |
| Lasso | 3.96 |
| VAR(1) | 4.05 |
| Lag ridge | 4.13 |
| Tuned ridge | 4.18 |
| Small CNN | 4.22 |
| Small LSTM | 4.36 |
| Small GRU | 4.48 |
| Repeat last month | 4.85 |

The lowest error in this comparison came from a simple autoregression. It still forecast 18.95% for March 2020 against 81.25% observed. The paired error difference against repeating last month was −0.96 points. The central 95% resampling interval was −2.12 to −0.24. The calculation draws 1,000 circular block samples, each with sixteen six-month blocks of paired differences. The sign check enumerates all 256 sign flips of the eight yearly averages. Signs may be dependent or asymmetric. Neither comparison adjusts for selecting among 20 alternatives. The ranking is descriptive.

For ridge, a rolling distribution applies previous log forecast residuals to the new prediction. The first test uses 24 walk-forward errors from 2016–2017. The central 80% interval covered 73 of 96 observations. Mean width was 11.98 points, mean 10th and 90th percentile pinball loss 1.27, and mean continuous ranked probability score 3.39. The logistic event score was 0.0968 against 0.1226 for the frequency baseline. There were only 13 positive months.

## Explanations

The preselected ridge fit has a log intercept and one contribution per input. Each linear interventional SHAP value equals its coefficient times the difference from its training mean divided by the training scale. Contributions add exactly on the log scale. Correlated signals make individual attributions sensitive to feature choice. The interactive change to the last reading propagates through all three overlapping log averages. Partial dependence averages the forecast at a fixed feature value across training observations. Feature permutation shuffles one contribution within each test year 30 times after forecasts have been scored. Shuffled combinations may be unrealistic. None establishes causality.

## Risk and stability

Initial summaries use 2008–2017. They report population moments, adjacent return and squared deviation correlations, an intercept-only Dickey–Fuller regression without lagged differences, standardised cumulative deviations and rolling 24-month correlations. No unit-root or break date is declared from these descriptive screens.

For each holding and a monthly rebalanced 60/20/20 equity, gold and gilt example, sort monthly losses from largest to smallest. Take the observation at zero-based position floor(0.05 × count) for historical 95% VaR. Average the worst 5% by mass, including a fractional boundary observation, for expected shortfall. The later 96 months update these estimates before every comparison. Only six observations populate the initial tail. The extreme-value fit was withheld under the stated 30-observation screen. The sequence comparison withdraws ₹1 at each month end from ₹100 after applying that month's portfolio return, with a zero balance floor. It assumes immediate access without fees or tax.

## Reproduction

After the standard build, run `node research/study.js` for the ranking or `node --test tests/study.test.js` for chronology, gradient, attribution, risk, export and scoring checks. The build reads SQLite in read-only mode through Node 24's built-in SQLite module. The local report is embedded in the generated validation bundle.
