# Product comparisons · 0.6

This offline calculator compares separate uses of one monthly payment. It does not pool money across products. The two examples start with no existing balance and ask for no account numbers. They are separate from My goal and By age.

## How to read the result

The **balance** is the account value before a request. **Cash** is the amount assumed to be released immediately under one illustrated route, before tax. A purchase of an annuity is neither immediate cash nor a loss. A retained amount stays in the account. The [Income view](income.md) can apply an assumed level payout to each simulated Tier I annuity purchase.

Each age on the chart is a separate first request at that age. Moving the slider leaves the selected check age unchanged. The initial point is zero before the first deposit. The single-balance check applies the rules at the selected age to a hypothetical account balance. It leaves the annual projection and its export unchanged.

The model compares a future bill with each simulated balance and then with each simulated cash amount. The average gap uses only paths with a shortfall. It excludes borrowing and supplementary funds. The gap in the worked example below measures cash unavailable at the time of the hypothetical request.

### Example at 18

A child opens at age five. The example assumes ₹5,000 per month for 13 years, 60% equity in the market proxy, a 0.5% additional annual cost, 5% inflation and a ₹12 lakh bill at 18. The ₹7.8 lakh of deposits are level. The Vatsalya example assumes fresh KYC and exit at 18. Under the simulated returns, 3,592 of 4,000 balances meet the bill and 2,561 immediate cash amounts do. The difference is 1,031 paths. These counts illustrate a possible liquidity constraint, with no calibration claim.

The Sukanya scenario assumes the same monthly deposits by the fifth of each month and an illustrative annual rate of 8%. The balance is ₹13,45,607 after 13 years. The first eligible education request is limited here to ₹6,72,803.50 before display rounding. The maturity figure assumes the withdrawal never occurred and deposits continue through the fifteenth year. This is a separate hypothetical path.

## Market model

For NPS examples the All Citizen Tier I, ordinary Tier II and Vatsalya views reuse the same sequence of 4,000 paths. Each draws two-year blocks of paired monthly Nifty 50 total returns and SBI Gilt Fund Regular Growth NAV returns from 2008–2025. The chosen equity share and remaining gilt share are reset monthly. These proxies omit corporate debt, scheme-specific NAVs, real implementation charges and life-cycle switches. The controls limit the illustrated equity share to 0–75% for adults and 50–75% for the child example. They do not implement a scheme allocation election.

Deposits enter at the **start of the month**. Multiply the sum of the opening balance and deposit by the weighted monthly gross return and the twelfth root of one minus the annual fee fraction. This timing differs from the flexible accounts under By age. Today’s cash divides future cash by the assumed compounded price factor. All amounts are pre-tax. The illustrations exclude rebates, deductions, transaction delays, account closure expenses and the tax treatment of withdrawals.

For every path and every year, apply the access rule to the balance before sorting immediate cash amounts. A distribution of balances crossing an exit threshold can change order after applying the rule. As a result, cash at the median balance can differ from median cash. Annual exports include both. Coverage uses unrounded amounts and a floating-point tolerance below a paisa.

## Account assumptions and sources

Rules were reviewed on 28 December 2026 and are held constant for illustration. Recheck eligibility, documentation and future rules before relying on a result. The versioned constants and source links are in `app/product-rules.js`.

### Adult

The [normal exit options in the PFRDA regulations, page 31](https://npstrust.org.in/sites/default/files/act-and-regulations-documents/exits-and-withdrawals-under-the-national-pension-system-regulations-2015-last-amended-on-16-december-2025.pdf#page=31) include the 80% cash route within the ₹8–12 lakh band. For a separate calculation of tax at exit, see [Withdrawals](methods.md#retirement-withdrawals). The product and retirement projections remain pre-tax.

The [PFRDA All Citizen model](https://pfrda.org.in/en/schemes/national-pension-system/nps-for-all-citizen-models) and [NPS Trust normal exit guidance](https://npstrust.org.in/normal-exit) describe the exit options. The example assumes a resident citizen joining the common scheme at ages 18–59. It limits projections to 40 years and age 75 for modelling. Those limits are application choices. It excludes government, corporate, special, tax-saving and post-60 entry cases.

- A normal exit is assumed after 15 years of subscription or at age 60, whichever comes first. The default full-cash route applies through ₹8 lakh. For higher balances the illustrated route takes 80% in cash and buys an annuity with the remainder. In the band above ₹8 lakh through ₹12 lakh, the single-balance panel also shows the alternative of ₹6 lakh upfront and the rest in an annuity or systematic unit redemption over at least six years.
- An earlier exit assumes full cash through ₹5 lakh. Above this, the example uses 20% immediate cash and an 80% annuity purchase.
- The [NPS Trust account FAQ](https://npstrust.org.in/sites/default/files/inline-images/05-All-Citz-Mdl-Faq.pdf#page=7) gives deposit minimums. Level monthly Tier I deposits start at ₹500. The Tier II comparison assumes an active Tier I account and an initial deposit of at least ₹1,000. Ordinary Tier II uses the same market projection and assumes unrestricted withdrawal. The app omits this row for smaller level payments.
- The [Public Provident Fund Scheme, 2019](https://www.nsiindia.gov.in/writereaddata/SchemeRules/PublicProvidentFundSchemeRule.pdf) supplies the PPF constraints. For a new April opening, year one is the opening financial year. At the start of year seven the first ordinary withdrawal is capped at half the lower balance from the end of years three and six. Later requests use the corresponding rolling years. The scenario assumes no loan, default or earlier withdrawal. Maturity follows 16 full financial years in this setup. Subsequent years retain the balance without deposits. By age still has its own optional five-year extension model.

### Child

The [Vatsalya scheme guidelines](https://npstrust.org.in/sites/default/files/circulars-documents/NPSVatsalyaSchemeGuidelines2025.pdf#page=10) took effect under the [23 February 2026 notification](https://pfrda.org.in/documents/33652/153574/Circular%2BNPS%2BVatsalya%2BScheme%2BGuidelines%2B2025%2Beffective%2Bfrom%2B23rd%2BFeb%2B2026.pdf). This example assumes an eligible minor, a valid guardian and a qualifying first education request. It uses level payments from ₹250. Before 18 the model waits three completed years and caps that request at 25% of contributed principal or the balance if lower. At age 18 it assumes exit after KYC. The full-cash exception uses a strict threshold below ₹8 lakh. At ₹8 lakh the example releases ₹6.4 lakh and allocates ₹1.6 lakh to an annuity. Continuation, repeated requests and transitions after 18 are excluded.

The [Sukanya Samriddhi Account Scheme, 2019](https://www.nsiindia.gov.in/writereaddata/SchemeRules/SukanyaSamriddhiAccountSchemeRule.pdf) covers a new account for an eligible girl under ten. The first education request at 18 or after Class 10 uses the lower of documented expenses and half the preceding financial year’s closing balance. The example assumes eligibility and documentary approval. Deposits stop after 15 years. The separate full-maturity illustration lasts 21 years. It excludes marriage closure and repeated requests.

### Small savings arithmetic

For PPF and Sukanya a hypothetical opening at the start of April aligns year ends with financial years. The deposit control selects credit by the fifth or later in each month. With no interim withdrawals, the eligible balance is the previous balance plus the new deposit only if paid by the cutoff. Annual interest equals the sum of monthly eligible balances times the annual rate fraction divided by twelve, rounded to the nearest rupee. At the start of the next financial year the illustration checks what can be released. The account and age are assumed to advance together. This is an annual approximation, without actual dates of birth or transaction timestamps.

Both examples use ₹50 payment increments and an annual deposit limit of ₹1.5 lakh, assuming no other use of that limit. Inputs outside the small-savings example are flagged separately and never reduced silently. Rate inputs are hypothetical constants. Actual administered rates can change. Different deposit durations mean different totals paid in. The unused payment after a stop earns nothing in this comparison and is excluded from account balances.