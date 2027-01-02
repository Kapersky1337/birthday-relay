# Birthday Relay · analysis protocol

Written on 26 December 2026 before fetching daily counts. I saw the rounded scale and exact annual totals for cat and dog impounds, including 2,400 in 2024, 2,565 in 2025 and 2,399 to date in 2026. This local note records design choices. There is no external preregistration.

- Quantify the additional admission records a time-limited conditional pledge can support if a donor agrees to a six-day extension on a gifted date. One unit pairs with at most one intake. Equal funding shares have no claim to cover an animal's full first-day costs.
- Count Sonoma cat and dog admissions per day from January 2020 to November 2026. Missing dates count as zero recorded admissions. Estimate each day's distribution from the preceding three complete calendar years, pooling the same weekday in the target and adjacent months. Smooth with a quarter weight on the full history. Assign date targets by descending estimated probability a marginal share will match, breaking ties deterministically across the calendar.
- Fix 2,400 synthetic pledges per full year. Test on 2023, 2024, 2025 and separately January to November 2026. Prorate 2026 by day count. Compare to evenly spaced pledges and a month-only predictor. Sensitivity at 1,800 and 3,000. Quantify gains from shifting the calendar and from changing the donor's conditions separately. All target slots are assumed booked. No estimated conversion lift.
- Match on day zero or days zero to six inclusive, truncated at the end of each test period. Serve earliest expiring eligible share first. Include an unconstrained annual pool for perspective. Verify against exhaustive matching on miniature examples. Use a partial consent stress test.
- The 2027 demo uses 2023–25 as 2026 is incomplete. This is a retrospective count replay with possible data revisions, no causal claim and no transfer claim to other shelters. No live integration or donations.

## Second site

After seeing Sonoma results and before downloading Austin counts, apply identical rules to Austin's archived public-domain records from 2017 to 2024. Score all of 2020–24. Include COVID-era years. Count one cat or dog per distinct local animal ID per day, dropping duplicate records within a date. No cross-site matching or personal identifiers are needed. Set that year's pledge budget to the rounded mean annual count of the previous three full years and rerun Sonoma under the same policy for a like-for-like check. This secondary prospective rule avoids hindsight from fixing a budget near the measured total.

## Adoption anniversary exposure

After Austin and Sonoma tests, before querying daily Sonoma outcomes, use each 2022–24 cat or dog adoption record's calendar date as one possible anniversary in the next year. Omit 29 February if that date has no exact counterpart. Simulate 10%, 50% and 100% independent participation, three requested shares per returning adopter, aggregate reservations capped at the modeled daily targets. Compare no extension to six extra days with all opt-ins and to no cap. Publish failed demand and lost requests alongside matches. These are hypothetical demand tests. Distinct adoption records can belong to the same person.

## Additional exploratory tests

After examining both archives, compute the minimum number of later assignments at each possible matched total. Every matched pair stays within the original year and its own permitted window. The upper envelope is a hindsight calculation for the 2,400-share Sonoma schedule. See [the derivation and bounds](FRONTIER.md).

Separately, give one quarter of shares, rounded down independently each year, a later expiry. Compare permission for the least likely marginal same-day matches against the mean of 100 uniform draws without replacement per year, seeded by 4200 plus year. For Sonoma use 2,400 shares per year and for Austin the rolling budget. Ties prefer higher slot numbers, then the modular date order from targets. This exploratory exercise uses a rule chosen after viewing the main results. It can neither estimate consent rates nor show an effect on collections.

## Revision of 31 December 2026

Made after the first version was reviewed, with every earlier result already seen. These are product changes and one exploratory test. None of the earlier scores were re-run or re-chosen.

- Money is taken at checkout, in test mode, instead of after a match. An unmatched share goes to general care or back to the donor, as the donor chose beforehand. The matching rule itself is unchanged.
- The page now computes the forecast in the browser from daily counts. `ledger.test.mjs` checks that it reproduces the 365 targets and means in `model.json` exactly.
- Small rescue test. Keep each Sonoma arrival with probability 0.07, seed 2027. Forecast 2023, 2024 and 2025 from the three thinned years before each. Report the forecast and observed chance of an arrival on a date and within seven days, the Brier score against the prior base rate, and the share of a lone three-share gift that matches in one day and in seven. The 0.07 rate was picked to land near one arrival every two days. No other rate was tried.
- The cost cases use published prices and assumed take-up. They are not estimates of demand.

Later the same day, after an independent review of the revision:

- The small rescue test gained two plain baselines (the share of days with an arrival over the prior three years, and over the last 180 days), a Brier score for the weekly odds, and 100 other thinnings (seeds 0 to 99). Having seen that the weekly odds lost to the last-180-days rate in 214 of 300 tests, the page was changed to use that plain rate for the weekly odds below one arrival a day. That choice was made on these same tests and has not been checked on fresh data.
- The cost cases were added to the notebook with a year-scale reading at two sizes, and the older consent-cost analysis and its bounds were moved to appendices.
- Ledger fixes from the review: a payment that lands after a date was confirmed, a released flag, the bank fee on a returned gift, and a limit that counts only unpaid gifts. Each has a test.
