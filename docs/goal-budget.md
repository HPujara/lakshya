# Several goals, one household budget

From **Family**, choose **Plan up to ten goals**. Edit the shared household budget through **Edit income, expenses & loan**. The original two-goal planner uses simulated market paths. This separate illustration uses a constant return entered by the user. Its targets, savings, monthly limit and cash changes apply only to this comparison. The two plans are alternatives and do not draw cash simultaneously.

## Inputs and timing

- Choose one to ten goals. Use unique names, an amount in deadline rupees, existing savings and a deadline within 480 months of the first budget month. Exclude those earmarked balances and any linked deposit from opening household cash.
- The monthly limit is a fixed ceiling on new savings across all goals. Cash above the ceiling stays in the household account without interest. The annual rate is a hypothetical effective rate on goal balances before tax and fees. No default represents a market forecast.
- Add up to 24 changes. A new take-home salary replaces the previous amount at the start of its month, including any anniversary raise that would otherwise apply that month. Future raises follow the original budget anniversaries. A pay interruption reduces actual salary to zero without erasing the underlying pay level. Bonuses and one-off expenses apply once. Enter amounts after any tax you wish to allow for.
- Changes with the same date add together. Use only one replacement salary per month. A linked deposit includes each scheduled payment once. Avoid entering a linked receipt again as a bonus.
- Monthly cash first covers scheduled loan instalments, then overdue instalments and living costs. Unpaid instalments carry forward without additional fees or interest. Unpaid living costs are reported in their month and do not create future debt. These conventions are simplifying assumptions.
- The reserve uses regular outgoings and the scheduled instalment. One-off expenses reduce available cash but do not increase the reserve target. Goal contributions can use only money left above that reserve.

## Funding rules

At each month start, calculate the monthly rate as the twelfth root of one plus the annual rate, minus one. Grow the current balance forward through the remaining months to the deadline. Divide the positive shortfall by the future value of equal month-end deposits of ₹1. At a zero rate this divisor is the number of months remaining. Recompute after each actual deposit.

**Deadline order** fills the earliest goal’s requested monthly amount, then continues in deadline order until funds run out. Equal deadlines follow the order on screen. **Proportional** divides the same available budget in proportion to each goal’s current monthly request. Neither strategy pays more than requested.

On each deadline, the plan pays as much of the target as possible from that goal after the last deposit. The unpaid portion stays recorded as a shortfall. A surplus remains separately earmarked and is excluded from household cash. There is no borrowing across goals and no later contribution to an expired goal. The household ledger ends at the final deadline, even if the loan continues.

## Worked check

Suppose there is no growth, opening savings are zero and ₹100 a month is available. Goal A needs ₹100 this month and B needs ₹200 next month. Both initially request ₹100.

| Approach | First month A | First month B | Second month B | Total missed |
|---|---:|---:|---:|---:|
| Deadline order | ₹100 | ₹0 | ₹100 | ₹100 |
| Proportional | ₹50 | ₹50 | ₹100 | ₹100 |

The first approach funds one goal in full. The second misses both deadlines by ₹50 each. The rupee gap is identical. Compare both the shortfall and the number funded. Adding gaps across dates does not convert them into present value.

## Inspect and export

Select a month to see requested deposits, actual deposits, spending, reserve, goal payments and remaining balances. The CSV includes both ledgers, assumptions, monthly cash changes and individual goal totals. Figures retain full numerical precision until display. The file contains personal financial information when populated with your details. Store it privately. Reloading the page clears unsaved edits.

## Market paths for the same deposits

**Compare 4,000 paths** first uses the two fixed-rate budgets to obtain each goal's monthly deposits. It holds those amounts and deadlines fixed. The market test replaces the fixed rate with sampled equity and gilt returns. It does not recalculate required deposits in response to market gains or losses. Amounts earned above an early goal's target remain outside later goals.

Each pair of plans uses the same two-year blocks from the 18 aligned calendar years of Nifty 50 total returns and SBI Gilt Fund regular growth NAV changes, 2008–25. Blocks are drawn with replacement using the goal engine's fixed seed. Their first month becomes the first budget month even if the calendar months differ. All goals on one path see the same returns until their own deadlines. The remainder after equity goes to gilts. The example restores weights monthly and deducts the extra annual percentage cost through a monthly factor. The fund NAV already reflects the fund's own expenses. Interest and returns apply before that month's deposit.

Each goal's displayed percentiles are calculated from its balances immediately before payment. Joint coverage counts complete paths, preserving which goals succeeded together. An unpaid household bill in the deterministic budget disqualifies that schedule from the stricter combined count on all paths. The comparison does not model market-driven changes to income, premiums, living costs, household cash, taxes or deadlines.

**Example.** Using the starting household, three default goals, 60% equity and 0.5% extra cost, the deadline-first schedule met every target on 2,395 paths and the proportional schedule on 225. Of the 4,000 paths, both worked on 223 and neither worked on 1,603. These counts are sensitive to the targets, order, costs, deposit budget and short historical sample. They are scenario frequencies, without calibration as real-world probabilities. Use the separate export for the full deposit ledgers and the path report for the two gap totals on every shared sequence.

## Multiple loans

Family accepts one fixed-rate balance and up to five more outstanding loans. All existing loans start with a payment in the first budget month. Each additional loan can have one rate change from its second instalment onward. A change uses the scheduled balance at the previous month-end and recalculates the payment over the months left, keeping the original end date. The annual percentage divided by 1,200 gives the monthly decimal rate. Zero-rate balances amortize in equal parts. The final payment clears any residual scheduled principal and interest.

Household cash pays current instalments in display order and then outstanding arrears in the same order. Missed dues move to an arrears ledger as the contractual principal follows the original schedule. The illustration omits late fees and interest on arrears. The reserve uses current instalments once. Settled loans drop out of the reserve. Living costs, savings and the linked deposit follow the same budget rules with or without additional debt.

The monthly budget and both goal strategies use the combined schedule. Life events adds any separate scenario mortgage once and carries remaining existing-loan payments into retirement, including rate changes. Working-life arrears are due in the first retirement month. Avoid including the same loan in household expenses, outstanding balances and the scenario mortgage. Exports give separate input terms and combined cash flows.

## Adaptive deposits and gain reserves

The Family comparison takes the proportional plan’s affordable monthly cash amounts after living costs, loan dues, the cash floor and any deposit transfers. Each strategy faces exactly the same 4,000 paired paths. It never draws new salary, borrows from the future or sells another goal’s assets to fill a gap.

1. Fixed deposits preserve the proportional plan’s rupee amounts for each goal. Equity and the gilt fund reset to the selected weight each month. This is the control for the original stochastic budget.
2. Adaptive deposits use the same weights. After monthly returns and costs, divide each goal’s remaining positive gap by its months left including this one. Allocate this month’s available total in proportion to those amounts. If every gap is zero, retain the planned allocation. Deadlines are final. Each month’s decision uses only returns observed so far.
3. Adaptive + glide starts with the same allocation rule and lowers the equity target over the last 36 months. Multiply the starting weight by the smaller of 1 and months remaining divided by 36. Existing funds trade back to target only when the difference exceeds the selected absolute percentage-point band. New contributions always use the target.

The optional gain reserve deducts a user-selected fraction of positive gains over opening savings plus contributions. Apply it to the estimated balance used for the allocation decision and to the final deadline value. The interim estimate does not remove money. Mean gaps include funded paths at zero. Gained and lost paths compare each policy to the fixed plan on identical draws. The assistant reports these values and the largest average gap from the glide case.

This is a simplified liquidation scenario. It excludes turnover costs, tax on earlier trades, holding-period classifications and loss offsets. The 2026–27 tax worksheet is separate. The budget can copy the worksheet’s incremental amount once as a dated expense. That reduces available cash for all three strategies. Avoid setting aside money twice for the same sales.
