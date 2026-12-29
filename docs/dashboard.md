# Comparing two savings plans

Open **Explore → Compare two monthly mixes**, or use **Open dashboard** below the By age chart. The current column reads the By age form. You can use a pinned monthly mix for the trial or type new amounts. There is no target field. No changes flow back into the original plan.

## Reading the dashboard

- The headline shows the final median in future rupees. The difference compares two medians before rounding. Changes in total contributions appear separately. Different mixes can change both the amount invested and its return.
- The timeline shows the median at each age. Use the slider with arrow keys, Home or End. Switch to today’s rupees to discount both lines for inflation. The toggle only affects the timeline. See **Annual balances** for the equivalent table.
- Deposits include opening savings. An early withdrawal reduces the balance but leaves the amount paid in unchanged. Growth adds funded emergency spending back to the ending balance before subtracting deposits.
- **Where the money goes** shows starting monthly shares and trial ending medians. Asset medians need not occur on the same path. A locked PPF balance contributes to total wealth and stays outside the available amount.
- **Match current** copies the original deposits. Returning from By age after changing just rates or ages preserves the trial. Changing the original monthly mix starts a fresh comparison. Reloading discards the trial.
- **Save report** downloads a self-contained, script-free HTML copy. It contains both mixes, annual balances, a summary of outcomes and shared settings. Use Print to produce a PDF. Keep this file private.

## Asking about a figure

The savings dashboard and **Scenarios → Life events** include an offline assistant. It recognises a limited set of English questions. A local matcher picks an explanation and fills its numbers directly from the active calculation. It cannot edit plans, search the web or choose investments.

| Ask on the dashboard | Result |
|---|---|
| How much will I have at age 45? | Both nominal medians at that age, if inside the timeline |
| What changed? | Difference in median balances and deposits at the slider age |
| What is it worth today? | Discounted amounts, years and assumed inflation |
| What is available? | Final median after excluding any locked PPF |
| Explain the range | Trial lower and upper cutoffs at the selected age |
| How does it work? | Number of paths, block length and years of source history |

On Life events, ask “What counts as funded?”, “What are paired paths?” or “Explain retirement coverage”. The assistant uses that household comparison. A fully funded path must meet both goals and all bills. The retirement share alone checks retirement bills. These are different events.

Question text is cleared on submission and excluded from downloads, browser storage and URLs. Unsupported requests receive a fixed response. The displayed explanation clears when its inputs change. If a number is invalid, correct it before saving a new report. See the [local interface](local-api.md) and [simulation assumptions](scenarios.md).

## Where numbers come from

```mermaid
flowchart TD
  A[By age inputs] --> B[Current mix]
  A --> C[Trial deposits]
  H[Paired monthly observations] --> S[Seeded sample of historical blocks]
  S --> D[Current balances]
  S --> E[Trial balances]
  B --> D
  C --> E
  D --> F[Annual percentiles and differences]
  E --> F
  F --> G[Chart and table]
  F --> I[Local explanations]
  F --> J[Private HTML report]
```

The two plans share each sampled market year. The engine calculates the distributions independently and then subtracts their reported medians. All outcomes are conditional, pre-tax illustrations. See [research methods](methods.md) for the underlying limitations.
