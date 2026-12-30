# Replaying a portfolio

Open **Markets → Portfolio replay**. Choose one of six equity indices, one of five debt indices or the SBI gilt fund, and one of two gold ETFs. Enter two whole-number weights. The remainder goes to gold. The 31 common months run from June 2023 through December 2025. See [asset definitions and sources](../data/README.md#debt-and-gold-comparisons).

## Monthly ledger

1. Start at the previous trading close. Split the starting sum and first deposit by target weights. Later deposits use those same weights. The monthly amount increases after each 12 deposits. Keep full precision until display.
2. Apply each observed monthly change to the corresponding holding. The first path restores the original weights at the chosen interval, measured from the first month. The second path never trades existing holdings. Both skip a final reset.
3. At a reset, sum the absolute deviations from target rupee values and divide by two to measure one-way turnover. Multiply by the cost in basis points divided by 10,000. Allocate the remaining value by target weight. This illustrative haircut excludes purchases, taxes, exit loads, spreads and transaction-specific fees.
4. For a time-weighted return, divide each closing balance by the previous close plus new deposits, then compound those ratios. Measure drawdown against the previous high of that compounded series including its initial value of one. Month-end samples miss declines within a month.
5. Deflate each deposit and closing balance using the combined all-India CPI level of the opening month divided by the level at that cash flow. Subtract deflated deposits from the final real balance for the real gain. December 2025 CPI is provisional. This is a retrospective use of the 12 January 2026 vintage.

## Worked check

With ₹100 split equally, a 20% rise in the first asset and no change in the second leave ₹60 and ₹50. Moving ₹5 restores the target before costs. A 100 basis point cost leaves ₹109.95 split equally. If the first asset then falls 10% and the second is flat, the final values are ₹104.45 with the reset and ₹104 without it. This synthetic case is covered by the tests.

The CSV includes the date range, sources, cash flows, holdings, costs, nominal and real values and compounded growth. Index returns include reinvestment. The gilt NAV already reflects expenses. ETF closing prices exclude distributions. The series have different pricing conventions. No historical result is used to select a future allocation.
