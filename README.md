# Birthday Relay
**Zeel Patel** · A shelter fundraising prototype for an adoption anniversary.

[Live demo](https://kapersky1337.github.io/birthday-relay/) · [103-second walkthrough](https://youtu.be/dh1QBymbGag) · [Kaggle notebook](https://www.kaggle.com/code/zeelpatel15/birthday-relay-the-cost-of-one-more-match)

Open [the interactive demo](index.html) in any modern browser or watch the [103-second walkthrough](walkthrough.mp4). Both work offline. The gift card is local. All funding, reminders, checkout and user behavior are simulated. No service collects money or pet names.

![Birthday Relay pledge form](cover.png)

## The experiment

On the anniversary of taking a pet home, a donor chooses how many shares of first-day care to pledge. An unchecked option lets them add up to six more days. A share cannot cross the last authorized date. Within any day, all arriving cats and dogs share the accounting credit equally. The shelter would receive the pooled funds directly.

A public archive replay asks whether improving date recommendations matters more than asking the donor for permission. First hold the budget at 2,400 hypothetical shares per year. Compare one and seven days using the same targets and 7,279 historical admissions in Sonoma County, 2023–25.

| Method | Original date | With six more days |
| --- | ---: | ---: |
| Even dates | 5,185 | 6,805 |
| Month forecast | 5,201 | 6,943 |
| Weekday and season | 5,411 | 6,954 |

The six-day extension paired 1,543 additional shares under the weekday forecast. A fully unrestricted annual pool could fit 7,114. These are conditional matches. There is no measured fundraising uplift or animal welfare outcome.

For a second test, budget each year using the preceding three annual totals. In Austin, 2020–24, the weekday forecast scored 46,843 same-day and 51,595 weekly matches. **A simple even calendar beat the weekly forecast by 19**. Early pandemic disruption left substantial surplus.

Then drop the assumption of a fully pledged calendar. Carry 1,685 actual Sonoma adoption dates into the following year. At a simulated 10% independent return rate with three shares each, no calendar cap and universal permission, approximately 501 shares matched on average over 100 draws. With one day, 396 matched. Capping reservations at the date forecast would lower weekly matches to 464. That is why the interface makes a suggestion and lets a household pledge up to nine shares.

## How many permissions does one extra match need?

Take the fixed Sonoma plan. A total of 1,543 more shares could match under universal permission. The fewest extended shares that can reach that maximum, with perfect knowledge of all future arrivals, is 2,748. If keeping the same-day total is a condition, the limit is 6,606. These are different objectives.

Open **How many shares really have to move?** Set the slider to 1,543. Even an ideal assignment fits only 6,768. Choose **One match short**, then **Reach the limit**. The last match takes another 27 permissions. Follow the [28-step relay](chain.png) and see how one assignment change in February connects to July while the six-day limit holds on every share.

![The cost of the final match](cost.png)

[Minimum cost derivation](FRONTIER.md) · [Assignment and price certificate](permission-certificate.json). The [notebook](Birthday-Relay.ipynb) verifies each of the 40 segments with integer arithmetic and tests a separate forecast-based selection rule against random allocation.

## Inspect the proof

Use **The evidence** in the demo and expand **Can anyone match more with the same permissions?** The proof for the fixed weekday plan contains daily counts, suggested shares, the matches and a list of marked dates in each year. Day zero is 1 January. All inputs are integers.

1. Inspect the permitted dates of each share. Release is its pledge date. Expiry is six days later or the end of that test period, whichever comes first.
2. An assignment can use at most the number of recorded arrivals on the marked dates. On all remaining dates it can use at most the number of shares with at least one allowed day outside the marked set.
3. The bound for the three complete years is 3,274 + 3,680 = 6,954. Serving the nearest expiry first achieves that count. The browser checks both the bound and the feasibility of the daily match counts. Nothing here proves a different targeting plan could not do better.
4. For each date with `n` admissions and `m` matched shares, the accounting weight for each admission is `m / n`. No credit is assigned when `n` is zero. Payment belongs to the common care pool. The policy treats same-date arrivals equally without claiming that equal spending would meet every individual need.

## Reproduce

Run [Birthday-Relay.ipynb](Birthday-Relay.ipynb) with Python 3.10 or later. No dependencies, internet or API keys are needed. The notebook contains the aggregate inputs, the statistical study, the small-case matching tests and the model export used by the page.

To rebuild from the source files with Python and Node 22+ installed, run the following commands. Browser checks use installed Chrome on macOS or Playwright Chromium elsewhere.

```sh
npm install
npm run build
npx playwright install chromium
npm test
```

- `analysis.py` generates `model.json` and tests the scheduler against 1,029 exhaustive assignments. See [the design notes](protocol.md) for the order in which scenarios were chosen.
- `certify.py` checks 40 cost segments, verifies the daily extension counts and exports the certificate.
- `notebook.py` packages and executes the portable notebook, checking output equality.
- `build.mjs` bundles the model with strict TypeScript and Tailwind into a single static HTML file. Only `index.html` needs serving.
- `verify.mjs` tests form behavior, expiry, impossible dates, receipts, downloads, all replay options, browser network calls, accessibility and responsive sizing.
- `node walkthrough.mjs` requires FFmpeg with libx264 to regenerate the captioned silent recording from live browser interactions.
- [The full analysis and pilot assumptions](writeup.md) cover payment reconciliation, costs, safeguards and evaluation. [The mobile screenshot](mobile.png) shows the layout on a narrow screen.

## Sources and limitations

- [County of Sonoma Department of Health Services](https://data.sonomacounty.ca.gov/d/924a-vesw) provided the underlying public records. Daily cat and dog admissions span January 2020 through November 2026, with adoption counts from 2022–24. Distinct impound counts agree with record totals within each date.
- [City of Austin](https://data.austintexas.gov/d/wter-evkm) provided the public-domain 2017–24 cat and dog archive. Distinct animal IDs per date remove 36 repeated or missing same-day IDs. Later repeat admissions can still appear.
- `fetch.py` contains the exact aggregate queries. Running it is optional. It checks for revisions to the 26 December 2026 snapshots. Missing dates mean zero recorded events. All shared inputs are aggregate statistics. No animal-level data, personal details or live PetFinder.my requests are involved.
- Date sponsorship already exists, including [RSPCA South Australia](https://www.rspcasponsoraday.org.au/). The project tests bounded permission, equal accounting and an independently checkable allocation. It claims no priority over related fundraising systems or matching algorithms.
- Full calendars assume every target slot is pledged. Simulated returns and consent can differ substantially from actual choices. Neither archive establishes effects in Malaysia. A live test would require local validation and a comparison with unrestricted giving.

## Reuse

© 2026 Zeel Patel. Original software is available under the [MIT License](LICENSE). Original text, illustrations, video and notebook are available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The public Kaggle notebook also carries the [Apache 2.0 license](https://www.apache.org/licenses/LICENSE-2.0). Source records retain their original terms. AI assisted with modeling, implementation and drafting.
