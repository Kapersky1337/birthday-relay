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
