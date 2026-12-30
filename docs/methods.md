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

## Household cash flow

**Family** keeps the original whole-budget split and redirection experiments. A separate affordability check uses the split that stops contributions at each deadline. Opening cash excludes the two goal balances and any linked fixed deposit. Pay and expenses step up on each anniversary of the first budget month. Dependants add the entered monthly cost per person. A pay interruption removes salary for the specified consecutive months starting at the one-based month number. This is independent of a plan-level contribution pause.

The monthly loan rate is the nominal annual percentage divided by 1,200. A level instalment amortises a fixed opening principal over the remaining months. A zero-rate loan uses equal principal payments. The last payment clears any fractional remainder. Available cash pays the scheduled instalment first, then any overdue instalments and current living expenses. Unpaid instalments enter a separate arrears account and incur no extra interest or penalties here. Unpaid living costs are recorded as a gap once. The ledger separates the contractual loan balance from overdue payments.

The reserve is a chosen number of months of current living costs plus the scheduled EMI. Each month invests at most the requested amount above the reserve, split proportionally. Excess cash stays in the account without interest. The extra opening buffer equals the largest positive difference between the reserve target and projected closing cash under the full payment schedule, rounded up to rupees. The calculation assumes every bill is paid and the reserve is restored by each month end.

**Include my existing reinvested deposit** reads the current Fixed deposits form on this device. The deposit must have opened by the first budget month. Partial and full withdrawals enter once on their payout month. At maturity only the residual is transferred. Payments before the start are excluded. A deposit already closed before the start is rejected. Cash received after the last goal falls outside the horizon. The comparison is before tax and assumes receipts can cover costs in their calendar month.

The same 4,000 market paths price actual payments at month end. Growth, deadline, fees and the first goal's emergency expense retain their original timing. The cash ledger has already applied any pause, delay and annual step-up. Each transfer enters only once. Household gaps and both goals' investment outcomes are reported separately. The affordability view cannot determine whether an overdue loan would be refinanced or repaid under actual bank terms.

## Two historical stress tests

The market-year experiment in Stress tests and By age replaces one year of every sampled path with January through December of 2008, 2013 or 2020. Only that year is overwritten, even if it falls inside a sampled two-year block. The middle option uses the earlier central year for even horizons. The named replacement is allowed outside the selected sample. A one-year plan has one position. Each replay retains any expenses, pauses, rates, inflation, extra costs and tapers. Synthetic flat and crash overrides are disabled in this experiment and its own baseline. In By age, replacement uses the same year for all three market series and the current contribution mix. In the goal planner the matched gilt year is used only for the gilt option. Charts index Nifty 50 total return to 100 at the prior December close.

Monthly windows advance one month at a time without wrapping, using complete consecutive histories. Each window resets plan years and their cash flows at its own start. In M months of history and a Y-year plan there are at most M − 12Y + 1 complete windows. The slider ranks by final balance when selecting the lowest or highest result. Drawdown is calculated from monthly portfolio growth before contributions. This experiment also suppresses synthetic flat and crash overrides. The calendar-year table in Evidence continues to use the full active plan, including those overrides. The monthly CSV includes its actual settings.

## Forecast checks

Annual forecasts use expanding history, trailing ten years and a zero-return point forecast. For each year 2016–2022 the training set ends in December of the previous year. CRPS is the mean absolute forecast-to-outcome distance less half the mean pairwise forecast distance. Brier score is the mean squared error of the predicted loss probability. All seven realised years were positive. The zero-return baseline therefore scored zero Brier error. This is a warning about the sample rather than evidence that it can identify losses.

Monthly risk is annualised root mean squared daily log return, using 252 sessions per year. Ridge regression uses averages of log volatility over the prior 1, 3 and 12 months. It predicts log volatility, then exponentiates the estimate without a bias correction. The intercept is unpenalised. The fixed penalty is 1. Each monthly forecast is fitted on earlier labels only. January 2011 through December 2022 supplies 144 tests. The comparisons repeat last month, average the trailing 12 months or smooth squared monthly volatility with a three-month half-life. See the [volatility experiment](model-card.md#monthly-volatility-comparison) for the paired error analysis. No formal superiority claim follows from lower errors in this sample.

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

## Fund sales

The tax calculators use the [Income-tax Act, 2025, as amended in 2026](https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf) and [Finance Act, 2026](https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1#page=29). They cover selected resident individual cases in the tax year from 1 April 2026 to 31 March 2027. Inputs stay separate from portfolio projections. A 4% cess applies to the illustrated base tax. All examples exclude surcharge, rebates, unused basic exemption and tax filing adjustments.

For a sale in one demat account, enter all purchases still held in a single scheme from 1 February 2018 onward. The model applies [first-in, first-out under section 67(7)](https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf#page=124), preserving input order for ties. Cost divided by purchase price gives original units. For each sale, the basis consumed is the original cost of the units sold. Each unsold unit keeps its original basis. Enter the remaining cost for a previously reduced lot. Do not include a holding with older units outside the supported dates.

| Selected fund | Short-term rule | Long-term rule |
|---|---|---|
| Qualifying equity-oriented fund meeting the STT conditions | Up to 12 months at 20% | 12.5% on gains above the unused share of the ₹1,25,000 annual threshold |
| Unlisted specified debt fund | Units acquired from 1 April 2023 use the entered marginal rate irrespective of holding period | Older purchases exceed 24 months in this window and use 12.5% |
| Gold ETF listed in India, outside the specified fund definition | Up to 12 months at the entered marginal rate | 12.5% without the equity threshold |

Check the product and sale-year classification before using the calculator. [Section 76](https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf#page=144) covers the specified fund definition, including more than 65% in debt and money market instruments or at least 65% in qualifying fund units, based on annual averages of daily closing figures. The other rules use sections 2(101), 108 and 196–198. The calculator does not apply indexation. Within the sale, short-term losses can reduce long-term gains before applying any equity relief. Long-term losses cannot reduce short gains. Other transactions, carried losses, grandfathering, brokerage, exit loads and transaction levies are excluded.

**Full sale.** In the equity example, ₹20,000 short gains and ₹2,00,000 long gains produce ₹4,000 + ₹9,375 + ₹535 = ₹13,910 in tax. This leaves ₹6,06,090 from ₹6,20,000 in proceeds.

**Cash target.** The calculator searches for the smallest gross sale in paise that meets the requested net cash, using continuous mutual fund units. The final step can sell the whole balance. For gold ETFs it searches whole units. An ETF gross budget rounds units down. A net target rounds up to the first sufficient unit. Each extra sale adds positive cash after modelled tax because the tax on additional gains is less than the additional proceeds. Losses can reduce the reserve. The model rejects unreachable targets. Execution prices, minimum order sizes and fund precision may change receipts. The CSV retains unrounded results.

## Retirement withdrawals

The [exemptions in Schedule II, items 3–6](https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf#page=595), [Schedule XI, Part A, paragraph 8](https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf#page=663) and [section 124](https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf#page=186) apply to the selected payment scenarios.

- **NPS Tier I.** The resident All Citizen example joins at 30 and closes at 60. Under the [exit table on page 31](https://npstrust.org.in/sites/default/files/act-and-regulations-documents/exits-and-withdrawals-under-the-national-pension-system-regulations-2015-last-amended-on-16-december-2025.pdf#page=31), it takes full cash up to ₹8 lakh, then uses the 80% route for larger balances. It allocates the remainder to a same-year annuity. The example assumes deductible contributions, exempts up to 60% of the total balance and applies the entered marginal rate to excess cash. On ₹20 lakh, ₹16 lakh goes to cash and ₹4 lakh to an annuity. At 20% plus cess, tax on ₹4 lakh is ₹83,200 and estimated net cash is ₹15,16,800. Future pensions and alternative payout schedules are excluded.
- **Recognised EPF.** Only a qualifying final settlement after at least five continuous years is illustrated. Transferred recognised balances can bring previous service into the count. Shorter service requires separate review because exceptions exist. The example assumes annual taxable interest on excess contributions and any taxable employer benefits have been addressed separately.
- **PPF.** The example assumes an eligible maturity payment from a compliant account. It excludes early closure and partial access. See the [PPF scheme](https://www.nsiindia.gov.in/writereaddata/SchemeRules/PublicProvidentFundSchemeRule.pdf).

## Annual contribution deductions

The salaried scenario compares ceilings under [sections 123 and 124](https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf#page=185), [section 202](https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf#page=265) and [Schedule XV, paragraph 1(y)](https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf#page=676). Use qualifying salary including eligible dearness allowance, excluding other allowances and perquisites. Only eligible amounts should be entered. Sufficient eligible income is assumed. The illustration omits Vatsalya, UPS, self-employment, other deductions and perquisite taxation.

Under the old regime the first ₹50,000 of personal Tier I payments uses the separate deduction. The remainder may use up to 10% of qualifying salary inside the ₹1,50,000 shared limit after other eligible section 123 payments. No rupee is used twice. Employer NPS uses a separate 10% ceiling, rising to 14% for central and state governments. Under the new regime only the employer amount is counted here, capped at 14%. These ceilings alone cannot determine tax payable or a preferred regime.

## Product access comparisons

The separate [product model](products.md) compares cash released under alternative schemes with the underlying balances. It uses beginning-of-month pension deposits, and an April opening for small savings. It does not modify the goal or age planner inputs.

## Markets

The Markets page is a historical replay over the full calendar years selected between 2008 and 2025. The first December close sets each index to ₹100. Every subsequent month applies the observed return of each holding. Your mix rebalances to the chosen weights each month. The gilt share is the remainder. There are no deposits, withdrawals, additional fees, taxes or trading costs. Nominal values are the default. After inflation starts no earlier than January 2014, using December 2013 as the earliest base. Switching back preserves the selected dates. Each monthly return factor is divided by the ratio of that month’s CPI to the prior month’s CPI. The chart, correlations, drawdowns, rolling windows and ratios are recomputed on the resulting series. The editable reference is an annual nominal rate in nominal mode and a real hurdle in constant-price mode. See [the data card](../data/README.md) for the vintage and imputed months.

For N monthly returns in a period, annual growth is the ending wealth ratio raised to 12/N minus one. Annual volatility is the sample standard deviation of monthly returns times √12. The monthly comparison rate is the twelfth root of one plus the annual reference rate, minus one, in decimal units. Downside deviation is the root mean square of negative deviations from that rate, with better months counted as zero and all N months in the denominator, times √12. Annualised arithmetic excess return is 12 times the mean monthly return less 12 times the monthly comparison rate. Divide it by volatility for Sharpe and downside deviation for Sortino. Divide annual compound growth by the magnitude of the maximum drawdown for Calmar. Zero denominators leave the corresponding metric blank. The √12 convention does not account for serial dependence.

Drawdown measures the loss from the highest observed month-end value, including the opening level. The recovery date is the first month-end at or above the previous peak following the deepest trough. It may fall outside the selected window. Each rolling period starts a month later and reports annualised compound growth. A period from January through December includes January’s return. Windows overlap. Correlations are Pearson coefficients for the aligned monthly returns. The CSV includes the initial December anchor and leaves returns blank wherever a period is incomplete.

The Nifty series reflects gross total return. The gold ETF series uses market prices and the managed gilt fund uses growth NAVs. These histories differ in construction, availability and embedded costs. A maximum loss based on month-end observations can miss intramonth declines.

## Retirement and interest income

See the [income methods](income.md) for the NPS handoff, monthly retirement spending, additional starting cash, EPF interest and quarterly deposits.

## Important exclusions

Portfolio projections exclude tax and net redemption. The application does not assess eligibility, execute trades, predict prices or give buy/sell recommendations. The fixed-rate series is deterministic. It has no default, interest-rate shock or reinvestment uncertainty. Inputs are volatile in-memory browser state. CSV exports include financial assumptions and are private to whoever saves them.
## Multiple sales

**Prices & tax → Compare multiple sales** uses the purchase rows for one holding and the same 2026–27 classification rules as the single-sale example. Add up to 36 dated sales in chronological order. Enter units and unit price. A sale cannot use a later purchase. Purchases on a sale date are available before that day's sales. Ties follow the order entered. Each sale reduces the oldest lot's remaining units and rechecks holding periods on that sale date. A single purchase can generate short and long gains on different dates.

After each transaction, sum the short and long results separately across all sales entered so far. Offset the remaining short loss against positive long gains. A long loss cannot offset short gains. Apply any remaining qualifying equity threshold once to adjusted long gains. See [Income-tax Act, 2025, section 108](https://www.incometaxindia.gov.in/documents/20117/43006/Income-tax-Act-2025_2026_2026-08-25_10-41-45_a1d3cd_en.pdf/b6240d88-c54c-d2b6-04ee-5703d0bcde4f#page=143) and the sale rules above. A loss left after the calculation is an unused amount in this example. The tool makes no finding about carry-forward eligibility.

The reserve change equals the new aggregate estimate minus the previous estimate. Subtract it from sale proceeds to get illustrative cash after setting aside tax. A later loss can release a reserve. The sum of the cash estimates equals total gross proceeds minus the final estimate. This convention does not determine actual taxes paid, refunds or advance-tax due dates.

For example, a qualifying equity holding with ₹2 lakh of long gains, ₹10,000 of short gains and an unused threshold of ₹1.25 lakh produces an estimate of ₹11,830 including cess. A subsequent ₹80,000 short loss reduces the cumulative short result to a ₹70,000 loss. Offsetting this against long gains leaves ₹1.30 lakh before the threshold and ₹5,000 after it. The revised estimate is ₹650. The reserve falls by ₹11,180. This example assumes the full basic exemption has already been used, no other holdings, a constant marginal rate where relevant, no tax carried in and no surcharge or brokerage.

## Combined sales and ordinary income

This worksheet covers one resident individual under the new regime in 2026–27. Enter ordinary taxable income after deductions, with the entered capital gains excluded. Use signed gains and losses with the same security eligibility as the single-sale worksheet. One copied holding uses the staged ledger’s net short and long amounts before any tax reserve or equity exclusion. Clear sample rows first. Reconcile other gains and losses independently.

- For each loss year, apply long losses to ordinary long gains then qualifying equity long gains. Apply short losses to ordinary short, equity short, ordinary long and equity long gains in that order. Current losses go first. Then use already eligible prior losses, oldest first. This is a disclosed scenario order that may affect the answer. Only unused losses from the eight preceding financial years are accepted. The oldest year expires after this illustration. Carrying a balance into a return depends on eligibility and filing history. See [sections 108 and 111](https://www.incometaxindia.gov.in/documents/20117/43006/Income-tax-Act-2025_2026_2026-08-25_10-41-45_a1d3cd_en.pdf/b6240d88-c54c-d2b6-04ee-5703d0bcde4f#page=143).
- Ordinary short gains join income for the [section 202 bands](https://wmstatic-prd.incometaxindia.gov.in/web/guest/w/section-202-78). The first ₹4 lakh has a zero rate. Each subsequent ₹4 lakh band increases by five percentage points up to 30% above ₹24 lakh. Apply the qualifying equity threshold once. Apply the single-sale special rates to remaining special gains. Rebate and marginal relief under [section 156](https://www.incometaxindia.gov.in/documents/20117/43006/Income-tax-Act-2025_2026_2026-08-25_10-41-45_a1d3cd_en.pdf/b6240d88-c54c-d2b6-04ee-5703d0bcde4f#page=195) depend on total income and cannot exceed ordinary slab tax. Apply 4% cess after relief.
- Compare the combined estimate with the ordinary-income-only case. The difference includes any reduction in the rebate. The Family copy action rounds a positive difference up to whole rupees for March 2027. This is a budgeting date, without any payment deadline inference. Repeating the action replaces the copied row.

The calculation stops above ₹50 lakh or if special gains require a basic exemption adjustment below ₹4 lakh of ordinary income. It omits surcharge, alternative regimes, other special income, statutory rounding, credits and filing determinations.

## Single bond

Markets → Bond yield solves for the nominal annual discount rate that equates the purchase cost to all remaining coupons and principal. A second solve includes the purchase fee. Discount each equal period at the annual rate divided by payment frequency. Modified duration divides the present-value-weighted average time to payment by one plus the periodic yield. For the yield shock the calculator discounts every payment again, keeping the contractual cash flows fixed. This assumes settlement on a payment boundary, redemption at par, no default, no embedded options and no tax. See [RBI examples on government securities](https://m.rbi.org.in/commonman/English/scripts/FAQs.aspx?Id=711).

## Selected market stress windows

The drawdown report also compares complete periods selected retrospectively. It uses the current mix, date selection and inflation basis. Each series starts with its own high at the first month-end, so a prior decline cannot leak into the window. Maximum drawdown uses only highs reached by each date. The periods illustrate episodes and cannot identify causes.
