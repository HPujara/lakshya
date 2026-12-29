# Scenarios

Open **Scenarios** from the main navigation. The three tabs answer different questions. Each has a separate CSV export. Switching tabs retains edits in memory. The original planners and their default random draws are unchanged.

## Life events

The two timelines start in the first budget month in **Family**. They read the primary and secondary goal costs, savings, deadline, split, pay, dependants, living costs, loan, cash reserve, income interruption and optional deposit link. **My goal** supplies contribution increases, fees, inflation, defensive asset, delay, pause, emergency expense, market shocks, history preference, block length and taper. The example retirement account is a separate balance. Do not enter a home down payment twice if it already appears as a goal.

For a single-change experiment, set the changes to zero, including the earlier retirement, extra years and additional monthly contribution fields. Then change just one input. The built-in changed example combines retiring three years sooner, extending the final age by five years and trying to save another ₹3,000 per month. These are illustrative inputs.

### Timing

- Each working month follows the [household ledger](methods.md#household-cash-flow). Salary grows on the budget anniversary. Overlapping income pauses count once. The pay growth change applies to future raises and to scheduled retirement deposits. Salary and retirement contributions stop together.
- The down payment and first new EMI fall in the first month of the purchase year. A medical bill falls in the first month of its stated year. Both use future rupees. The extra EMI is an expense stream, with no house value, loan proceeds, refinancing, tax effects or proceeds from a later sale. Missing any working bill fails the combined test. The original Family loan retains its own amortisation and arrears ledger.
- The inflation change affects regular living costs and the current-rupee retirement bill after the specified year. Goal prices still use the goal inflation assumption. The example assumes a level nominal pension beginning at retirement.
- After obligations, the reserve and both goal deposits, remaining cash can fund the scheduled retirement deposit. Unspent cash earns zero. Deposits to each goal stop at its deadline or retirement, whichever comes first. A later goal stays invested until its own deadline. Its surplus is never transferred to another goal. The first goal alone carries the plan's emergency expense.
- A linked reinvested fixed deposit must be open by the first month and finish before both retirements. Partial payments and the residual transfer once each. Money received before the budget begins is excluded.
- At retirement, cash above the last working reserve can be added to the retirement account. The same option applies to both cases. Remaining cash stays outside the retirement calculation. The portfolio is 60% equity and 40% gilt while working and 40% equity and 60% gilt after retirement. Both are rebalanced monthly. Each path carries its own retirement balance. Bills are paid before that month's investment return. Outstanding contracted EMIs continue and any overdue instalments are billed once on retirement. The model includes no additional late charges.

### Comparing the paths

The simulation uses 4,000 paths. It joins two deterministic 40-year draws using seeds 420061 and 730011. Both goals, the retirement account and both timelines share the year at each calendar position. The full paired equity and gilt sample covers 2008–2025 and the shorter option starts in 2011. A fixed defensive return still uses the aligned equity history here. The late equity fall and flat-year assumptions follow the primary goal's dates across the accounts. The historical block sampler works in whole years. The year starting at the first budget month is a synthetic year.

Success requires both goals, no working bill gap and every retirement bill paid through the final age. Count newly funded and newly unfunded paths by matching path indices. A difference of zero can still hide switches in both directions. The first missed retirement month is conditional on missing at least one payment. Timelines can contain up to 40 working and 40 retired years and end by age 100. These comparisons are pre-tax.

## Allocation

The feasible grid increments weights by five percentage points. Equity and gold have ceilings, gilt has a minimum, no position can be negative and weights total 100%. Under the default constraints the grid contains 109 mixes. Fit the five selection rules on 120 aligned monthly returns from 2008–2017. A separate later panel measures the same weights over January 2018 to December 2025. The archive has already been studied. The later panel is a retrospective check.

- **Minimum variance** selects the smallest population standard deviation. Annualised volatility multiplies monthly standard deviation by the square root of twelve.
- **Risk parity** minimises squared deviations of variance contributions from one third. Each contribution equals the asset weight times its covariance with portfolio returns, divided by portfolio variance. Correlated assets can have negative contributions.
- **Maximum diversification** maximises weighted standalone volatility divided by portfolio volatility.
- **Minimum CVaR** minimises the average loss in the worst 5% of months. The later window uses fractional weight at the 4.8-month boundary.
- **Goal coverage** maximises the share meeting the primary goal on 4,000 draws from the selection window. Ties use the lower volatility mix.

The efficient frontier contains the mixes with the highest annualised arithmetic mean return attainable under each volatility limit. It is the frontier of the discrete grid. The chart and historical risk statistics omit fees and personal cash flows.

The goal comparison replaces the original asset weights and history selection with monthly rebalanced three-asset holdings. The plan's timing, expense, shocks, fees and block length apply. Every candidate sees the same sampled blocks. Results in the main comparison table use the full 18 years, including the earlier selection window. The taper moves equity above 20% down to 20% over the final five years or the available shorter period. Gold stays level and the difference goes to gilt. The two allocations are identical over a one-year horizon. A high historical success share cannot identify a suitable investment for an individual.

### Rebalancing illustration

New cash first fills target shortfalls proportionally. The remaining net trades either stay unexecuted, execute in full, or scale by the same fraction to fit a user-entered tax budget. The model estimates positive gains from the assumed gain share of each sold amount. It applies one assumed rate and pays tax from outside the portfolio. Distance is half the sum of absolute differences between current and target weights. A restricted tax budget can leave the portfolio outside its target limits.

This is a one-time sensitivity illustration. It excludes actual tax classifications, acquisition lots, losses, thresholds, holding periods, transaction costs and settlement. Those rules vary across holdings. Use the separate [dated examples](methods.md#fund-sales) for their supported cases. No estimated sale tax is deducted from the allocation paths.

## Stability

The [design recorded before evaluation](simulation-design.md) specifies stream pairs, path counts, fixed examples and warning tolerances. Across the eight 4,000-path runs, the range in joint-goal success was 0.60 percentage points and the range in manual retirement coverage was 2.65 points. The median first unpaid retirement month varied by eight months among paths with a shortfall. At 8,000 draws the latter ranges were 1.10 points and three months. These are observed ranges across eight seeds. They measure numerical sensitivity within the chosen history and model only.

The alternative comparison replaces the fixed leg of the age illustration with the gilt fund and holds the monthly inputs fixed across samplers. Retirement remains a separate manual calculation. The regime sampler labels each source year by whether its monthly equity volatility is at least the sample median. It starts from observed state proportions, adds one pseudo-count per transition cell and draws an actual paired year uniformly within the sampled state. This creates a different return distribution and changes dependence across years. The 18-year record contains only 17 adjacent transitions.

The tail stress preserves the sampled year order and changes all three assets together. Annual scales are 0.85 with 90% probability and approximately 1.87 otherwise. Their expected squared multiplier is one. Within each selected year multiply deviations from each asset's overall mean monthly log return by that scale and convert back to simple returns. This finite mixture is an extreme-move stress. It does not estimate a mathematical tail index. Inspect the accompanying correlations, dispersion and kurtosis before interpreting the outcomes. Neither alternative replaces a planner default.
