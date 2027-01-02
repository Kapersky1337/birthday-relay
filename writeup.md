# Birthday Relay
### Give the date you met · Zeel Patel

Milo came home on 15 March. Each year his family can mark the day by paying for first-day care for the cats and dogs who arrive at a shelter on that date. They give three shares. One animal arrives.

Birthday Relay asks two questions before it takes the money. May a share also be used during the next six days? And if no animal arrives for a share, should it go to the shelter’s general care or come back to you? The donor sees the exact last date. A share never crosses it.

## What you can test

The [live page](https://kapersky1337.github.io/birthday-relay/) runs in test mode. No real money moves. [Watch the demo video](https://youtu.be/mj4WcNa1o5c) (1:49).

1. Open Milo’s gift link in the sample reminder, or fill the form with any date left in 2027.
2. Pay at the test checkout. Decline first if you like, then approve.
3. Read the receipt, then scroll to the shelter’s desk. Move the demo clock past the date, type the arrivals, and watch the gift settle and the payout change.
4. Press “Run the six abuse tests”.
5. Open “Use your own shelter’s records”. Load the small rescue or paste daily counts. The calendar and odds are rebuilt in your tab.

## Who pays, and how the money moves

Past adopters pay. The contest brief counts 89,000 adoptions through PetFinder.my, and every one has an anniversary each year. The reason to give is a date the family already celebrates. They keep a gift card with the pet’s name on it.

A shelter or adoption site that holds opted-in adopter contacts sends a reminder. It carries a signed link that pays for one gift. The donor pays at once through the shelter’s payment processor, which settles to the shelter’s own verified account. The processor reports the payment to a ledger in a signed message. After each date, staff enter that day’s arrivals from their intake log. Shares are matched earliest expiry first, and every arrival on a date gets equal credit. Unmatched shares follow the donor’s choice. The page never holds money.

Money is taken at checkout, not after a match, so a gift is never lost to a quiet day.

A share is RM 8 here, a sample price the shelter sets. The minimum gift is three shares, because a single RM 8 payment would lose 7.5% to bank fees.

## Safeguards

Each of these is built, runs in the demo and is covered by tests.

- **Signed callbacks.** A gift is marked paid only by an HMAC-signed message. A forged one is refused. A repeated one is counted once. A payment for an expired or already paid order is refused and logged for refund.
- **One-use links.** Reminder links are signed and pay for one gift.
- **Human check.** A hidden field, a minimum time on the form, and a real key or pointer press. Live, this would be Cloudflare Turnstile, which is free.
- **Limits.** One browser may have three unpaid gifts in ten minutes. The same pet and date twice needs a confirmation.
- **Review flags.** A burst of gifts without links, or far more shares on one date than the calendar suggests, is flagged. The ledger leaves a flagged gift out of the amount it reports as ready until staff release it or send it back. A flag is a note for staff. It does not lock money at the bank.
- **Verified payee, locked counts.** Gifts pause if the shelter is not verified. A day cannot be confirmed before it ends, and a confirmed count cannot be edited.

In the demo these run in the browser, so judges need no account. A visitor who clears their browser storage gets a fresh allowance. Live, the checks belong on a server. `server.mjs` runs the same ledger module behind HTTP as a tested sketch. It is not a deployment.

## The model, with its misses

For each date the forecast gives the distribution of arrivals. It uses the prior three years: the same weekday in the same and neighbouring months, with a quarter weight on all days. It suggests how many shares a date can use, and it tells the donor the chance that an animal arrives on the day and within the week.

It moves little money. With the default choice, unmatched shares go to general care, so the shelter receives the same amount either way. Matching changes the payout only for donors who ask for unmatched shares back.

Validation is in the notebook. Each test year is forecast only from the three years before it.

- **Error.** At Sonoma County the average miss was about 3.3, 3.2 and 3.4 arrivals a day in 2023 to 2025, against 3.7, 3.6 and 3.7 for a flat average.
- **Matching.** Replay 7,200 simulated shares on 7,279 real arrivals, a budget picked with the yearly totals in view. The weekday calendar matched 5,411 on the original date and 6,954 with six more days. Permission added 1,543.
- **Where it loses.** A plain month average reached 6,943 and was ahead in three of the four test periods. With budgets set only from past years it won again, 5,798 to 5,795, and an even calendar beat the forecast in Austin by 19. So the calendar only suggests, and donors may give above it.
- **Few donors.** If 10% of 1,685 real Sonoma adoption dates came back with three shares each, 396 shares matched in one day and 501 with permission.
- **A small rescue.** Thin Sonoma to one arrival every two days, about SPCA Selangor’s size, 100 times over. On the day the weekday model beat the base rate in 270 of 300 tests, though it ran low while intake rose. For the week it lost to a plain last-180-days rate in 214 of 300, so the page uses that plain rate for the weekly odds at a quiet shelter. A lone one-day gift matched 14% to 17% of its shares, and 73% to 85% with six more days. Below one arrival a day the seven-day window is ticked by default.

The browser forecast reproduces the notebook’s 365-day calendar exactly.

## Cost against funds

The page is static. The forecast is a table computed in the tab, so inference costs nothing. One month, 1,000 adopters invited:

| | Low | Middle | High |
| --- | ---: | ---: | ---: |
| Gifts (assumed) | 5 | 20 | 50 |
| Paid in | RM 120 | RM 480 | RM 2,000 |
| Bank fees | RM 4.55 | RM 16.20 | RM 51.00 |
| Sent back to donors (assumed) | RM 20.78 | RM 18.55 | RM 19.49 |
| Emails | RM 0.42 | RM 0.43 | RM 0.46 |
| Hosting and ledger | RM 20.90 | RM 0 | RM 0 |
| **Left for the shelter** | **RM 73.35** | **RM 444.82** | **RM 1,929.05** |

Fees are [Stripe Malaysia’s standard rates from 1 February 2027](https://support.stripe.com/questions/lower-standard-payment-fees-in-malaysia-from-1-february-2027): 1.3% + RM 0.50 by bank transfer, and 1.7% + RM 0.50 by card in the Low case. Until that date [the fee is 3% + RM 1.00](https://stripe.com/en-my/pricing), or RM 1.72 on a RM 24 gift. Email is [Amazon SES](https://aws.amazon.com/ses/pricing/) at US$0.10 per 1,000. [Static hosting is free](https://developers.cloudflare.com/pages/functions/pricing/), and the ledger fits [Cloudflare’s free 100,000 requests a day](https://developers.cloudflare.com/workers/platform/pricing/). The Low case still pays for the US$5 plan. US$1 is RM 4.18.

The assumptions have no evidence behind them yet: take-up of 0.5%, 2% and 5%, gifts of RM 24 or RM 40, and how many donors ask for money back. Staff time to enter one count a day is not priced.

**What that means in a year.** Every adopter has one anniversary a year, so 1,000 invitations a month needs 12,000 past adopters. One year of homes found at SPCA Selangor, [187 in 2024](https://www.spca.org.my/wp-content/uploads/2025/04/SPCA_AR2024c.pdf), would bring about RM 83 a year in the middle case. That is not worth a small shelter’s time on its own. All 89,000 adoptions, invited once a year, would bring about RM 8,100, RM 39,600 or RM 171,700. This is a feature for a platform that holds many adopters.

## What is simulated, and the limits

Simulated: the bank, the shelter’s verified account, the reminder email and the arrival counts. Real: the ledger, the signatures, the matching, the payout arithmetic, the forecast, and two public archives from [Sonoma County](https://data.sonomacounty.ca.gov/d/924a-vesw) and [Austin](https://data.austintexas.gov/d/wter-evkm).

Neither archive is Malaysian, and no donor has used this. Money can be sent back only when the last date is within 50 days, because [bank-transfer refunds close at 60](https://docs.stripe.com/payments/fpx/accept-a-payment) and [the fee is not returned](https://support.stripe.com/questions/understanding-fees-for-refunded-payments). Staff who confirm arrivals more than ten days late would miss that limit. A rescuer with no daily intake log can take gifts but gets no calendar.

The first live test should put this page against a plain donate link and measure net funds per invited adopter. Keep the simpler one if this cannot earn its place.

AI assisted with modelling, code and drafting.
