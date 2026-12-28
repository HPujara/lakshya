# Methods and limits

## Plan arithmetic

All inputs are examples. The horizon is a whole number of years. A target in current rupees grows by the annual inflation assumption plus the extra inflation stress. Future balances can be divided by the same factor for a today’s-rupees display.

Each year uses its selected equity share. The optional taper reduces it in equal annual steps towards 20% over at most five steps, never raising a lower weight. A single year keeps its initial weight. For each month, the engine blends the equity growth factor and the twelfth root of the annual fixed growth factor at that weight. With the gilt option, the observed monthly growth NAV ratio replaces the fixed factor and is paired with the same equity month. The engine then multiplies by the twelfth root of one minus the annual fee. This assumes monthly rebalancing without transaction costs and charges the fee to both components.

A contribution arrives after the month's growth. The planned monthly amount increases after each full contribution year. A pause skips the first selected months of a specified year. Permanent start delays postpone the step-up clock, while temporary pauses do not. The engine subtracts any emergency expense after the final deposit of its specified year. An unpaid expense fails the path permanently. The account resumes from zero with subsequent deposits, without a loan. Such a path is assigned zero goal coverage when measuring the bottom-decile shortfall.

## Scenarios

4,000 paths use a deterministic linear congruential generator with seed 420061. Each draw selects a contiguous year block uniformly from valid starting positions, with replacement. A partial last block is truncated. Months stay in order inside each sampled year. Blocks never wrap. Longer blocks underweight endpoint years. A fixed 40-year stream per path keeps matched comparisons aligned across deadlines. More paths reduce simulation noise but cannot create additional historical experience.

A late crash replaces equity growth in the penultimate year with the selected fall in its first month and flat performance for the remaining months. A one-year goal is stressed in its only year. The crash supersedes a flat-equity override. These are hypothetical stresses. Evidence replays actual consecutive monthly observations with all active plan assumptions and overrides.

The chart shows pointwise percentiles across paths. Its median line need not be one feasible path. The worst-decile gap averages the positive goal deficit among the lowest 10% of effective terminal balances. Drawdowns use the monthly growth index before deposits and withdrawals. The underwater duration counts consecutive year ends below a monthly peak, including incomplete recoveries. Daily losses may be worse.

## Reverse planning and family budgets

On a path the unconstrained balance at any date equals a base balance plus a coefficient times the first monthly contribution. The base carries existing savings and the full assumed expense. The coefficient accumulates growth-weighted deposits for one rupee of starting contribution. Solve both the expense-date constraint and the final target constraint, then take the larger nonnegative requirement. A positive gap with zero coefficient is unreachable. The sorted requirement at the ceiling of the requested fraction times path count is rounded up to whole rupees. Tiny floating-point deviations near an integer are removed.

For a household budget B and path-specific minimums a and b, both goals succeed if the first pot receives between a and B minus b. Sweeping integer interval starts and ends finds the largest number of jointly covered paths. A tie keeps the entered split if it already achieves that count. Otherwise the earliest best split is displayed. These are in-sample results. The main calculation stops each payment at its own deadline. An additional comparison redirects the earlier payment. Both plans share market paths, inflation, fees, step-ups and the shock date. Only the first pays the emergency expense.

The redirected calculation replaces all payments to the remaining goal after the earlier deadline with the entire stepped-up monthly budget. These payments enter the base balance since they do not depend on the initial split. The split coefficient applies only through the earlier deadline. Both policies respect the same pause months. After the deadline no accumulated capital crosses between accounts and any earlier shortfall still counts as a miss. With equal deadlines both policies coincide.

## Two historical stress tests

The market-year experiment in Stress tests and By age replaces one year of every sampled path with January through December of 2008, 2013 or 2020. Only that year is overwritten, even if it falls inside a sampled two-year block. The middle option uses the earlier central year for even horizons. The named replacement is allowed outside the selected sample. A one-year plan has one position. Each replay retains any expenses, pauses, rates, inflation, extra costs and tapers. Synthetic flat and crash overrides are disabled in this experiment and its own baseline. In By age, replacement uses the same year for all three market series and the current contribution mix. In the goal planner the matched gilt year is used only for the gilt option. Charts index Nifty 50 total return to 100 at the prior December close.

Monthly windows advance one month at a time without wrapping, using complete consecutive histories. Each window resets plan years and their cash flows at its own start. In M months of history and a Y-year plan there are at most M − 12Y + 1 complete windows. The slider ranks by final balance when selecting the lowest or highest result. Drawdown is calculated from monthly portfolio growth before contributions. This experiment also suppresses synthetic flat and crash overrides. The calendar-year table in Evidence continues to use the full active plan, including those overrides. The monthly CSV includes its actual settings.

## Forecast checks

Annual forecasts use expanding history, trailing ten years and a zero-return point forecast. For each year 2016–2022 the training set ends in December of the previous year. CRPS is the mean absolute forecast-to-outcome distance less half the mean pairwise forecast distance. Brier score is the mean squared error of the predicted loss probability. All seven realised years were positive. The zero-return baseline therefore scored zero Brier error. This is a warning about the sample rather than evidence that it can identify losses.

Monthly risk is annualised root mean squared daily log return, using 252 sessions per year. Ridge regression uses averages of log volatility over the prior 1, 3 and 12 months. It predicts log volatility, then exponentiates the estimate without a bias correction. The intercept is unpenalised. The fixed penalty is 1. Each monthly forecast is fitted on earlier labels only. January 2011 through December 2022 supplies 144 tests. The comparison models repeat last month or average the trailing 12 months. No formal superiority claim follows from lower errors in this sample.

2023–2025 is omitted from the forecast evaluations, but was inspected for reconciliation and used in the planning history. It is not a blind holdout. Freeze candidate specifications before obtaining new evaluation data. No calibration of multi-year goal shares is claimed. None of the forecast models feeds into the simulated paths.

## By age

This separate calculation uses current and future ages instead of a goal. The difference sets a whole-year horizon from 1 to 60. Equity and gold use the same sampled year in every path and the original within-year month order. Each sampled calendar year represents one plan year, even for the April PPF example. This makes no seasonal forecast. No money moves between accounts except for emergency spending. Account-level medians generally do not sum to the combined median. Each path is added first. The gilt series shares exactly the same sampled year as equity and gold. It is a separate account in this mode.

The chart's dashed line is opening balances plus gross deposits. The inflation switch divides each year's balances and cumulative nominal deposits by that year's price factor. It does not calculate the present value of each separate deposit. The cards distinguish future rupees and purchasing power. Growth adds back any expense actually paid and subtracts gross deposits including opening balances. The annual export includes both nominal and inflation-adjusted median balances.

Step-ups affect equity, gold, gilt and fixed savings. A pause skips the first months of the selected year for those accounts. An expense consumes available fixed savings first, then the gilt fund, gold and equity. A shortfall leaves the flexible accounts at zero and is flagged separately. Extra annual fees are spread over each month. The slower-growth test multiplies each monthly equity and gold growth factor by the twelfth root of 0.97. It changes neither PPF nor fixed growth. All comparisons reuse the sampled market paths, except when the block length itself changes.

### PPF illustration

[Public Provident Fund Scheme, 2019](https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=169), paragraphs 4, 5, 7, 11 and 12, provides the reference for app/rules.js. The model assumes one new account opened in April. The same amount is deposited every month, including during flexible investment pauses. The UI minimum of ₹500 per month is a consequence of the assumed uniform schedule and minimum opening deposit. It is not a statutory monthly minimum. The schedule also respects the ₹50 increment and ₹1.5 lakh financial-year cap assuming no other deposits count towards it.

The model uses the eligible balance for each month, crediting simple monthly interest annually. It assumes the chosen constant rate for every quarter rather than forecasting administered rates. The illustration's first full maturity is the end of the opening financial year plus 15 more financial years. The account then either retains its balance without new contributions or assumes valid five-year extensions with deposits. The app flags whether the account is between full maturity dates. Excluding its entire balance during those periods is a conservative simplification. Partial withdrawals, early closure, taxation, loans, eligibility, revival, exact bank rounding, changing rates and extension paperwork remain outside scope.

## Retrospective goal tests

The study in **Evidence** always uses the same example. It is independent of live user inputs. Starting in 2008, the first eight complete years form the initial history. At each January origin from 2016 onwards, only the earlier paired years enter the simulation or baseline. The evaluation stops at December 2025. No forecasts are made for incomplete windows. Earlier realised test years may enter subsequent expanding histories.

A hypothetical portfolio opens at ₹1 lakh and receives ₹5,000 at each month end. It rebalances monthly to 60% equity and 40% managed gilt exposure. Fees beyond the fund NAV, taxes, step-ups, withdrawals and additional stresses are zero. The terminal hurdle equals the nearest rupee to the same cash flows compounded at an illustrative effective 8% annually. The simulation uses two-year blocks and 4,000 paths with the standard seed. The baseline counts the fraction of consecutive earlier periods that would have reached the same hurdle. Each observed outcome replays the following one, three or five years.

| Years | Tests | Non-overlapping | Model Brier error | Historical baseline error | Inside 80% band |
|---|---:|---:|---:|---:|---:|
| 1 | 10 | 10 | 0.178 | 0.189 | 10 / 10 |
| 3 | 8 | 3 | 0.141 | 0.121 | 8 / 8 |
| 5 | 6 | 2 | 0.138 | 0.030 | 6 / 6 |

Lower error is better. All tested three- and five-year periods reached the hurdle. There are few non-overlapping periods and the training histories overlap. Observing 100% coverage can indicate an overly broad interval or simply the chosen period. Neither the sample nor this retrospective design supports a universal confidence claim.

The two historical return series were observed before designing this exercise. The one surviving fund introduces selection effects. The new goal diagnostics use 2023–2025 even though earlier annual and volatility model evaluations exclude those years. There is no blind holdout in this version. Run `node research/goal_validation.js` after preparing the inputs. The browser checks the generated report against both data fingerprints.

The additional five-mix [model comparison](model-card.md) skips one calendar year between training and evaluation. It is reported separately from the original 24 tests above.

## Custom monthly comparison

By age holds a copy of the five starting contributions until unpinned, reset or reloaded. Each update applies those amounts to the current projection assumptions and reruns the model using the identical sampled years. The dotted line is the pinned mix's median. The shaded range and paid-in line are for the current mix. The displayed change is the current median minus the pinned median, rounded to a whole rupee. It can reflect different contribution totals, investment returns and how much of a stressed expense was covered. It is a difference between two medians, which can differ from the median of paired changes.

## Starting-age illustration

The opening chart deposits ₹10,000 after interest each month. The monthly factor is 1.08 raised to 1/12. There is no starting balance, step-up, fee, tax or price adjustment. All starting ages share one vertical scale. The difference at 60 includes both the missed deposits and their growth. The example does not change any inputs in the planners.

## Purchasing power

For a base December, multiply the budget by the product of (1 + rate / 100) for each subsequent December through 2025. The function excludes observations released after its as-of date. Chaining first-published, rounded, provisional rates is an approximation. Revised index levels can produce a different result. For December 2015 to December 2025 the factor is 1.5702556, equivalent to about 4.62% a year.

The comparison in each planner holds nominal savings paths constant. It discounts the median balance using the entered rate, the historical compound rate and the entered rate plus two percentage points. Each row also includes any extra inflation stress. Goal mode compounds the target with the same factor. These checks do not change path outcomes or train the model on later prices.

## Full equity fund redemption

The [Income-tax Act, 2025 as amended in 2026](https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf) supplies the holding period, offset and rate assumptions in sections 2(101), 108, 196 and 198. The [Finance Act, 2026](https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1#page=29) supplies the cess assumption.

The example assumes a resident individual sells every unit of one qualifying equity-oriented fund between 1 April 2026 and 31 March 2027. The required securities transaction tax conditions are assumed satisfied. Purchases before 1 February 2018 are excluded. Each purchase amount divided by its NAV gives the units sold. The gain is the sale NAV times those units less the recorded cost. The model treats a holding as long-term once the sale date passes the twelve-month anniversary.

Aggregate gains and losses by term. A net short-term loss can reduce long-term gains. A net long-term loss cannot reduce short-term gains. Apply 20% on positive short-term gains and 12.5% on eligible long-term gains above the unused portion of ₹1,25,000. Add 4% cess to the two base taxes. In the example, short-term gains of ₹20,000 and long-term gains of ₹2,00,000 produce ₹4,000 + ₹9,375 + ₹535 = ₹13,910. This leaves ₹6,06,090 from ₹6,20,000 in proceeds.

This simplified estimate excludes surcharge, basic exemption adjustments, rebates, grandfathering, other transactions, carried losses, brokerage, exit loads and transaction levies. Calculations use unrounded units and display whole rupees. Do not use the result to file a return.

## Product access comparisons

The separate [product model](products.md) compares cash released under alternative schemes with the underlying balances. It uses beginning-of-month pension deposits, and an April opening for small savings. It does not modify the goal or age planner inputs.

## Retirement and interest income

See the [income methods](income.md) for the NPS handoff, monthly retirement spending, additional starting cash, EPF interest and quarterly deposits.

## Important exclusions

Portfolio projections exclude tax and net redemption. The application does not assess eligibility, execute trades, predict prices or give buy/sell recommendations. The fixed-rate series is deterministic. It has no default, interest-rate shock or reinvestment uncertainty. Inputs are volatile in-memory browser state. CSV exports include financial assumptions and are private to whoever saves them.