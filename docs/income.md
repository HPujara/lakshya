# Retirement, EPF and fixed deposits · 1.1

These three offline tools are under Products. Figures use INR. The deposit tool also includes a separate after-tax illustration. Rates are editable examples. Tax references were checked on 29 December 2026. The app does not fetch rates, provider quotes or account information.

## Monthly retirement income

### Starting assets

Manual mode separates investable savings from capital already earmarked for an annuity. Enter each amount once. The starting age can range from 19 to 85. A projection covers 1–40 years through at most age 100. These are model limits. The end age is the endpoint of the schedule, so age 60 to age 90 covers 360 months.

**Test retirement** under **For myself** selects the [Tier I comparison](products.md) and initially sets a 30-year horizon, limited to age 100. The linked calculation keeps each path's pre-tax exit cash and annuity purchase together. It uses neither the single-balance check nor a median account. It assumes all the cash can be invested. A one-time amount entered for the Tier I coverage test is a question about liquidity and is never automatically spent. To include a bill, use the expense field in Income. Changing Tier I inputs updates linked balances when Income reopens.

The annual annuity payout assumption multiplied by each path’s purchase amount and divided by twelve gives one level monthly receipt. Other pension income is added to that receipt. A payout percentage is a scenario parameter. Actual income depends on the contract and provider. See the [PFRDA exit and annuity regulations](https://npstrust.org.in/sites/default/files/act-and-regulations-documents/exits-and-withdrawals-under-the-national-pension-system-regulations-2015-last-amended-on-16-december-2025.pdf#page=21). The model excludes annuity capital from spendable balances, and omits mortality, survivor benefits, return of purchase price, tax, payment lags and inflation-linked contracts.

### Starting from By age

The **Test retirement** button in By age is available at projection ages 19–85. The linked test uses the current investment mix, including any accumulation stresses. It ignores the pinned comparison. Every path passes its remaining flexible savings and any PPF eligible for full withdrawal to the retirement model. A locked PPF balance stays outside this test even if it matures later. Available cash is reinvested in the retirement allocation. There is no annuity purchase on this route. A separately entered pension still applies.

An unpaid expense during accumulation reduces assets to the amount actually left, without borrowing. The earlier miss share is shown separately. Retirement coverage counts bills starting at retirement only. The model keeps the original order of all 4,000 outcomes before the chart sorts balances to display percentiles.

The spending selector preserves the entered digits and changes what they mean. Choosing today's rupees compounds the amount at the By age inflation rate plus any extra inflation stress for the full accumulation term. The first bill is rounded to the nearest rupee once. Choosing retirement-year rupees uses the entered amount directly and displays the implied purchasing power at the starting age. Both options use the retirement inflation field after the first retirement year. The pension and optional extra bill remain nominal amounts. CSV exports include both spending bases and the accumulation inputs.

### Timing and investment assumptions

At the start of a retirement month, apply the fixed receipts to the bill. Spending increases on each anniversary by the selected inflation rate. The optional extra cost is entered in future rupees and falls in the first month of its chosen retirement year. Surplus pension is left outside the portfolio. The remaining bill is withdrawn from available assets. A shortfall is recorded without borrowing. The remaining nonnegative balance earns the monthly portfolio return, with the extra fee expressed as a monthly multiplier.

The engine samples 4,000 paths of paired Nifty 50 total returns and SBI Gilt Fund Regular Growth NAV changes from 2008–2025. It rebalances monthly. Retirement uses two-year blocks and seed 730011, separate from accumulation seed 420061. The transition assumes a new sampled market sequence after retirement. No dependence across that boundary is estimated. Long horizons reuse the limited history.

The funding curve counts paths that have covered every monthly bill through each year end. An exact final payment counts even when it empties the portfolio. The reported first missed month is the median among paths with a miss, rounded up to a whole month. Mean unpaid includes the zero shortfalls of funded paths.

### Additional starting cash

For each month, discount the positive difference between its bill and pension receipts by all portfolio growth factors **before** the payment. Sum the discounted gaps for each path. Subtract the opening investable cash and floor the result at zero. Sort these additional amounts and round the 3,600th observation up to a whole rupee. This is the uniform top-up needed to fund at least 90% of the 4,000 sampled paths under the stated assumptions. It does not change annuity income. The test suite checks the boundary by rerunning with the computed amount and one rupee less.

The comparisons change only one assumption at a time. The smaller initial budget is rounded to whole rupees. The extra inflation row is omitted if it would exceed the 20% input ceiling. The historical stress substitutes paired 2008 returns for the first twelve months, keeping all later months unchanged. None of these sample shares establishes the probability of a future outcome.

## EPF passbook projection

Use the April opening balance and the employee and employer **EPF credits** visible in a passbook. Do not include a separate EPS pension amount in the employer credit. The tool starts after payroll allocation. It does not calculate statutory wages, membership, payroll ceilings, pension entitlements, tax or withdrawal rights.

The model uses the [EPFO monthly running-balance convention](https://eproceedings.epfindia.gov.in/uploads/judgement/279930000192025-1.pdf#page=3). The opening balance earns for twelve months. New monthly credits earn from the following month. For a constant monthly credit C and opening balance B, the year's eligible total is 12 × B + 66 × C. Annual interest equals this total times the assumed annual percentage divided by 1,200, rounded to a whole rupee. The following year starts with that credit included. The regular monthly credits increase separately on each annual step, rounded to rupees. The optional extra payment stays level. A second ledger removes only the extra payment so its own deposits and incremental interest can be separated. No missed or partial years, transfers or withdrawals are modelled.

## Quarterly bank deposits

Terms are whole years. Each quarter uses the nominal annual rate divided by four. Reinvestment retains accrued interest. The payout alternative removes quarterly interest and rolls just the principal at renewal. The chart adds payouts to principal without interest on those payouts. The present value comparison discounts each quarterly payout at its own payment date, then adds the discounted final principal. Each renewal repeats the original term at its own rate. Dates follow the opening day every three months. A short month clips the date to its last day without changing the original anchor. A deposit opened on 31 August 2023 has quarter dates of 30 November 2023, 29 February 2024, 31 May 2024 and 31 August 2024. These are illustrations using [a quarterly interest convention](https://sbi.co.in/documents/53471/54611/170821-Policy%20on%20Depositors%20Rights.pdf/b08a117b-5c6b-d678-ce49-3cbe4317d05b?t=1629197392998#page=31). The uninterrupted scenarios exclude actual day counts, bank rounding, early withdrawal, penalties and withholding.

The separate tax comparison takes the entered marginal percentage on [interest income](https://www.incometaxindia.gov.in/en/taxation-of-dividend-and-interest) and adds [4% cess on the tax](https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1#page=29). It assumes that effective percentage remains constant across renewals. It ignores personal exemptions, deductions, rebates, surcharge and changes in law. This is a quarterly cash reserve assumption. Actual tax payment and withholding dates can differ.

Each quarter the reinvestment ledger earns interest on the previous after-tax balance, sets aside the tax on that interest and reinvests the rest. The payout ledger returns the full principal at final maturity and discounts the after-tax payouts separately. The gap between gross and net reinvestment includes both tax reserved and compounding forgone. With ₹1 lakh at 8% and a 25% marginal rate, first-quarter interest of ₹2,000 leaves ₹1,480 after a ₹520 reserve. The insurance calculation continues to use the original pre-tax reinvestment balances.

The insurance illustration assumes eligible deposits at one insured bank held in the same right and capacity. It adds other balances, held constant across branches, to the reinvested deposit including interest and shows the portion above ₹5 lakh. Opening and quarter-end snapshots can miss an earlier crossing between dates. The [DICGC guide](https://www.dicgc.org.in/guide-to-deposit-insurance) explains aggregation and claim conditions. This comparison does not determine whether a specific deposit or claim is covered.

## Taking cash out

The optional withdrawal comparison models a divisible, reinvested deposit before tax. It follows the [RBI commercial bank deposit directions](https://rbi.org.in/SCRIPTs/BS_ViewMasDirections.aspx?id=13157) for the distinction between the contracted rate and the rate applicable to the amount and period actually held. Check the provider’s eligibility, minimum balance, allowable amounts and penalty policy. The program does not determine whether a bank permits partial withdrawal or quote a bank rate.

1. Set the opening date and terms. Choose any quarter date before final maturity. The final balance is already returned at maturity. Each date accepts one release. Changes to the calendar preserve the requested dates and flag any date outside the new schedule.
2. Enter a portion of the principal at the start of this term, excluding interest accrued within the term. Alternatively close the remaining deposit, including fractional rupees. The quarter’s cash receipt equals that principal multiplied by `(1 + adjusted annual percentage / 400) ^ elapsed quarters`. The adjusted rate is the larger of zero and the applicable rate for time held less the penalty in percentage points.
3. At a term boundary the original contracted rate applies through that quarter. Take out the requested slice, then renew the remaining balance including earned interest. Within a term, the remaining principal continues at the contracted rate from the same term start. Subsequent withdrawals reprice their own portion only.
4. Compare the remaining balance plus cumulative cash with an uninterrupted deposit using the same rates. Withdrawn cash earns zero. Discount every payment on its own quarter date and discount the residual balance at final maturity. The interest adjustment at withdrawal differs from the final gap because subsequent compounding also changes.

For example, releasing ₹1,00,000 after one quarter at a held rate of 5% less one percentage point gives ₹1,01,000. At the original 7% rate that portion would be worth ₹1,01,750 on the same date. The remaining deposit keeps its original rate.

The CSV keeps quarterly baseline figures separate from columns beginning with `withdrawal_`. The withdrawal comparison excludes tax and bank withholding. Tax and insurance figures belong to the uninterrupted examples. Results are illustrative and use full precision internally.
## Payroll and small savings history

In Products, use **PPF rate history** or **For a child → Sukanya rate history** to compare two monthly deposit schedules. The inputs are separate from the fixed-rate projection. Choose April 2016 through March 2026 or a shorter whole-financial-year interval. Each path starts from zero. Deposits range from ₹500 to ₹12,500 in ₹50 steps, a common illustrative subset. This assumes a qualifying account and no other subscriptions, withdrawals or defaults. Balances are not a calculation of withdrawal eligibility.

Annual percentages come from the National Savings Institute's [PPF history](https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=178) and [Sukanya history](https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=179). The PPF table prints a nonexistent 31 June 2019. We use the dated 1 July change to set June as the preceding month's last accrual. We use no rates beyond March 2026. Each annual rate is stored in hundredths of a percentage point. Accumulate balances multiplied by these integers and divide by 120,000 at the March credit, rounding to the nearest rupee with half up. For ₹1,000 deposited by the fifth throughout 2020–21, ₹78,000 of monthly qualifying balances earns ₹461.50 at 7.1%, credited as ₹462 in this illustration.

The dates fall on opposite sides of the qualifying-balance rule in the [PPF scheme](https://www.nsiindia.gov.in/writereaddata/SchemeRules/PublicProvidentFundSchemeRule.pdf), the [2016 Sukanya rules](https://www.nsiindia.gov.in/writereaddata/FileUploads/SSA2016Rules.pdf#page=7) and the [later Sukanya rules](https://www.nsiindia.gov.in/writereaddata/SchemeRules/SukanyaSamriddhiAccountSchemeRule.pdf). The earlier tenth-day and later fifth-day cutoffs both include deposits credited by the fifth and exclude those credited on the fifteenth for that month. Assume the credit has actually posted by the stated date.

### EPF pay illustration

Use **EPF → Estimate EPF credits from pay**. Enter monthly PF wages as classified by payroll. The tool does not derive them from gross salary. It applies the ordinary covered-establishment case in the [EPFO contribution summary](https://pmvbry-cdn.epfindia.gov.in/wp-content/uploads/2025/08/Annual_Report_2023-24.pdf#page=34) and [pension membership discussion](https://pmvbry-cdn.epfindia.gov.in/wp-content/uploads/2025/08/Annual_Report_2023-24.pdf#page=44). First-time enrolment above the ₹15,000 ceiling after August 2014 needs payroll confirmation. Existing members must specify EPS status.

On capped wages of ₹15,000, the standard 12% on each side is ₹1,800. For an ordinary EPS member under 58, 8.33% rounded to whole rupees gives ₹1,250 towards pension, leaving ₹550 employer EPF. The illustration assumes ordinary cessation of pension diversion at 58, with no deferred arrangement. See the [EPFO EPS handbook](https://epfindia.gov.in/site_docs/PDFs/EPFO_Rules-Regulations_PDFs/Handbook_EPS1995.pdf#page=38). The copy button updates only the two monthly EPF credits. Review any extra contribution and growth assumptions separately. Special rates, above-ceiling options, service history, deferred or higher pension, international workers and eligibility disputes require individual review.

## Recurring deposits

The calculator is an independent model of level monthly deposits at a fixed nominal annual rate. It uses whole quarters from 3 to 120 months. The first payment occurs at opening. Future dates keep the opening day where possible and move to the end of a shorter month. A January 31 start therefore produces February 28 or 29 and then March 31. There is no maturity-day deposit.

For a quarterly decimal rate q equal to the annual percentage divided by 400, let g be the cube root of 1 + q. Given a quarter’s opening balance B and monthly deposit D, interest is B × q + D × [(g³ − 1) + (g² − 1) + (g − 1)]. Round the credit to the nearest paise. Apply the selected percentage reserve to that credit and round to paise. Add the three deposits and interest less the reserve. A separate balance repeats the calculation without reserves. The difference in maturities includes the interest forgone on earlier reserves. Inflation-adjusted maturity divides the remaining balance by the assumed annual growth in prices over the term.

At a hypothetical 7% with ₹5,000 each month, the first quarter earns ₹174.66. With no reserve the 60-month balance is ₹3,59,663.96. For a ₹4 lakh nominal target, the smallest monthly payment is ₹5,561 under these assumptions. The calculator searches whole rupees between ₹1 and ₹1 crore using the same rounding and reserve rules, and flags a target above that range. Leave the target blank for a projection alone.

The reserve is an optional cash outflow. The model does not determine tax liability or quote a bank or post office. It assumes equal periods and on-time payments. Actual calendar day counts, holidays, product restrictions, missed payments, rebates, partial withdrawals and premature closure are outside this illustration.
