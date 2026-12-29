# Simulation checks

Recorded before the comparison. Retain the original seeds and planner defaults. Use paired common histories to examine changes to the sampler separately from changes to the household.

## Repeated draws

Use eight deterministic stream pairs. The first uses the existing 420061 accumulation and 730011 retirement seeds. Add 104729 to each for each subsequent repetition. For each stream take nested prefixes of 500, 1,000, 4,000 and 8,000 paths. Use the original two-year blocks. Record the following for each run.

- Joint funding share in the default Family view with contributions stopping at each deadline and 70% assigned to the first goal. Use the original 2006–2025 equity series and fixed defensive leg.
- Median nominal wealth for the default By age plan at 60.
- Share paying every bill from age 60 to 90 in the default manual retirement case and the median first unpaid month among paths that miss a payment. Report missing medians explicitly.

Compare the full range across streams and the largest per-stream change against its 8,000-path prefix. Nested prefixes are dependent. Flag a spread above 2 percentage points in either share, 5% of the mean median wealth or three months in conditional timing at 4,000 paths as a sensitivity warning. These are display tolerances only. The 8,000-path draw is not ground truth.

## Alternative samplers

After checking the repeated draws, compare paired blocks against an annual two-state sampler and a discrete heavy-tail stress. Use all 18 aligned years starting in 2008. Use identical initial contributions of ₹9,000 equity, ₹2,000 gold and ₹4,000 gilt with the default By age growth settings. Model manual retirement separately on the equity and gilt pair. Use the first stream pair at 4,000 paths. Compare terminal bands, first unpaid month, retirement coverage, monthly equity dispersion, excess kurtosis and cross-asset correlations. Keep all alternatives experimental regardless of results. These histories have already been examined.
