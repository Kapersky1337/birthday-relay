# Birthday Relay
**Zeel Patel** · Give the date you met. A birthday gift for the next cat or dog through a shelter’s door.

[Live demo](https://kapersky1337.github.io/birthday-relay/) · [Demo video](https://youtu.be/mj4WcNa1o5c) · [Kaggle notebook](https://www.kaggle.com/code/zeelpatel15/birthday-relay-the-cost-of-one-more-match) · [Writeup](writeup.md)

On the anniversary of taking a pet home, a donor pays for shares of first-day care for the animals that arrive at a shelter on that date. Before paying they answer two questions. May a share also be used during the next six days? And if no animal arrives for a share, should it go to general care or come back?

Everything runs in **test mode**. No real money moves, no message is sent, and nothing you type leaves the tab.

![Birthday Relay gift form](cover.png)

## Try it

1. Open Milo’s gift link in the sample reminder, or fill the form with any date left in 2027.
2. Pay at the test checkout. Decline first if you like, then approve.
3. Read the receipt, then go to the shelter’s desk. Move the demo clock past the date, type the arrivals and watch the gift settle and the payout change.
4. Press **Run the six abuse tests**.
5. Open **Use your own shelter’s records**. Load a sample, or paste your own daily counts.

![The shelter’s desk](desk.png)

## What is built

| Part | File | What it does |
| --- | --- | --- |
| Ledger | [src/ledger.ts](src/ledger.ts) | Orders, HMAC-signed payment callbacks, one-use gift links, rate limits, review flags, matching and payout. No DOM, no network. Money in whole sen. |
| Forecast | [src/forecast.ts](src/forecast.ts) | The notebook’s arrival forecast, ported to the browser. Builds a 2027 calendar from any shelter’s daily counts. |
| Cost model | [src/cost.ts](src/cost.ts) | The three cost cases shown on the page and in the writeup. |
| Page | [src/demo.html](src/demo.html), [src/demo.ts](src/demo.ts), [src/desk.ts](src/desk.ts), [src/study.ts](src/study.ts) | Gift form, test checkout, receipt, shelter desk and evidence. Bundled into one static `index.html`. |
| Reference server | [server.mjs](server.mjs) | The same ledger behind HTTP, as a tested sketch. Not deployed. Its header lists what a live system still needs. |
| Analysis | [analysis.py](analysis.py), [Birthday-Relay.ipynb](Birthday-Relay.ipynb) | Forecast validation, the permission replay on two archives and the small rescue test. Standard library only. |

## What the data say

Replay 7,200 simulated shares against 7,279 real cat and dog arrivals at Sonoma County, 2023–25. Each year is forecast only from the three before it.

| Calendar | Original date | With six more days |
| --- | ---: | ---: |
| Evenly spaced | 5,185 | 6,805 |
| Month average | 5,201 | 6,943 |
| Weekday and season | 5,411 | 6,954 |

- Permission mattered more than the forecast: six more days added 1,543 matches on the same calendar.
- The forecast loses in places. On the table above the month average was ahead in three of the four test periods. With budgets set only from past years it won again at Sonoma, 5,798 to 5,795. In Austin an even calendar beat the forecast by 19.
- The forecast moves little money. With the default choice, unmatched shares go to general care, so the shelter receives the same either way.
- At a small rescue, about one arrival every two days, a lone one-day gift matched 14% to 17% of its shares across 100 synthetic thinnings. With six more days it matched 73% to 85%. The page ticks the seven-day window by default below one arrival a day. For the weekly odds there, a plain last-180-days rate beat the forecast in 214 of 300 tests, so the page uses the plain rate.

These are matching tests on simulated gifts. Nothing here measures real donors, and neither archive is Malaysian.

## Run it

Python 3.10+ and Node 24+.

```sh
npm install
npm run page     # type-check, then bundle src/ into index.html
npm test         # ledger and forecast tests, then the browser test
npm run build    # also re-run the analysis and rebuild the notebook
node server.mjs  # the ledger behind HTTP on 127.0.0.1:8787
```

- `ledger.test.mjs` covers signatures against Node’s own crypto, forged and repeated callbacks, link reuse, rate limits, review flags, late and expired payments, matching, refunds, the year-end stop, the HTTP server, the cost table and the browser forecast against `model.json`.
- `verify.mjs` drives the built page offline in Chrome: the gift form, checkout, receipts, gift links, arrivals, payout, refusals, the six abuse tests, pasted records, the evidence, accessibility checks and seven screen widths.
- `node walkthrough.mjs` re-records the captioned walkthrough from live interactions. It needs FFmpeg with libx264.

## Earlier analysis

The first version of this page also carried a proof of the matching limit and a study of how many shares must move to reach it. They are still in the notebook, as appendices A and B, with [the derivation](FRONTIER.md), [the certificate](permission-certificate.json) and two figures, [chain.png](chain.png) and [cost.png](cost.png). See [protocol.md](protocol.md) for the order in which every test was chosen.

## Sources and limits

- [County of Sonoma Department of Health Services](https://data.sonomacounty.ca.gov/d/924a-vesw): daily cat and dog admissions, January 2020 to November 2026, and adoption counts for 2022–24.
- [City of Austin](https://data.austintexas.gov/d/wter-evkm): the public-domain 2017–24 archive, one cat or dog per distinct animal ID per date.
- `fetch.py` holds the exact aggregate queries. All inputs are daily counts. No animal-level data, personal details or requests to PetFinder.my are involved.
- Date sponsorship already exists, for example [RSPCA South Australia](https://www.rspcasponsoraday.org.au/). This project adds a bounded permission, a choice for unmatched money and a ledger a shelter can check. It claims no priority.
- The payment processor, the verified payee, the reminder and the arrival counts are simulated. The safeguards run in the browser in the demo. Live, they belong on a server.
- The money is small. Every adopter has one anniversary a year. In the middle cost case one year of homes found at a shelter the size of SPCA Selangor would bring about RM 83 a year, and 89,000 adopters about RM 39,600. See the writeup.

## Reuse

© 2026 Zeel Patel. Software under the [MIT License](LICENSE). Text, illustrations, video and notebook under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The public Kaggle notebook also carries the [Apache 2.0 license](https://www.apache.org/licenses/LICENSE-2.0). Source records keep their original terms. AI assisted with modelling, code and drafting.
