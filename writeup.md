# Birthday Relay
### Give the date you met · Zeel Patel

Milo came home on 14 March. His family would like to celebrate by helping animals arriving on the same date next year. They pledge three shares. Just one animal arrives.

What happens to the other two?

Birthday Relay asks one optional question. Can a share also be used during the next six days? A donor who declines gets the original date. A donor who agrees sees the exact last date before confirming. A share can never cross that boundary. Anything unused expires at no cost.

## Try it

Enter a pet’s name, pick a day in 2027 and choose up to nine shares. Nearby dates show suggestions learned from a shelter’s intake history. Each share is RM 8 in this example. It contributes to first-day care without implying that RM 8 covers the cost. The browser makes a commemorative card locally. No personal information leaves the tab.

On the sample receipt, try one arrival on the anniversary and five the next day. With a one-day gift of three shares, RM 8 matches. Extend permission and RM 24 matches. The five on the second day share two credits equally. The shelter receives a pooled grant. No payment depends on an animal’s looks or a popularity vote.

All payments, shelter connections, pledges and reminders are simulated. The two historical archives are real.

## A calendar that can admit when it is wrong

For each day, the forecast uses the prior three complete years. It combines the same weekday in the target and adjacent months with a 25% weight on the full intake distribution. Each additional suggested share goes to the date most likely to use it. The fifth share, for instance, needs at least five admissions. That rule maximizes expected one-day matches under the fitted distribution. We test multi-day performance separately.

At settlement, the available share expiring soonest goes first. A small downloadable proof checks the maximum possible matches under those permissions. A reader can inspect the dates, count the admissions there and add every share allowed to touch any other date. That gives an upper bound. The allocator reaches it. The notebook also checks 1,029 small examples against exhaustive assignment.

## What changed across two archives

First, assume a fully pledged calendar of 2,400 shares a year, a budget informed by known annual totals. In 2023–25, [Sonoma County](https://data.sonomacounty.ca.gov/d/924a-vesw) recorded 7,279 cat and dog admissions. Here is the result for 7,200 hypothetical shares.

| Calendar | Original date | With six extra days |
| --- | ---: | ---: |
| Evenly spaced | 5,185 | 6,805 |
| Month only | 5,201 | 6,943 |
| Weekday and season | 5,411 | 6,954 |

The forecast mattered most when the date was fixed. With the same weekday targets, universal consent found 1,543 more matches. Randomly extending only half the shares averaged 6,577 total matches across 100 trials per year. Unrestricted annual giving would accommodate up to 7,114.

Next, let the previous three years determine the budget. In [Austin](https://data.austintexas.gov/d/wter-evkm), the same model gave 46,843 original-date matches and 51,595 weekly matches across 2020–24. An even calendar with the same extension **beat the model by 19**. That is a reason to offer simpler calendars where the data warrant them.

A sold-out calendar is optimistic. So we also used the next anniversaries of 1,685 actual Sonoma adoption records. If 10% returned at random and each requested three shares, the average across 100 runs was 396 same-day matches versus 501 with permission. A hard limit at the forecast would have reduced the latter to 464. The final product uses suggestions and lets people give above them.

These are allocation tests. We have no evidence yet about real donor conversion, animal outcomes or performance at a Malaysian shelter. Missing record dates count as zero. Intake units can repeat across dates. The notebook includes year-level errors, partial 2026 data, other budgets and the pandemic downturn.

## A six-day rule with a 138-day consequence

An unused pledge on 26 February fits a 4 March arrival. That frees a 4 March pledge to match on 10 March. Continue the chain and one more arrival fits on 14 July. The 2023 replay lets you inspect all 28 changes. No pledge moves more than six days. One share was already flexible. The last match costs 27 more permissions.

This compares two possible schedules made with hindsight. No settled payment ever moves. For 2023–25, preserving all 5,411 same-day matches caps the total at 6,606. To reach 6,954 requires at least 2,748 flexible shares, even if we know every arrival in advance. The notebook proves the minimum by checking attainable schedules against cost bounds. The product tells donors that flexibility can mean matching later even if animals arrive on their date.

Could a forecast help when permission is scarce? Assume exactly one quarter of the slots, rounded down each year, can move. Choose the shares with the smallest forecast chance of matching on their own dates. In Sonoma, 6,223 match, against a random-selection average of 6,146. In Austin the counts are 50,671 and 50,303, but random selection wins in two of five years. This tests the value of forecasting in a simulation. Everyone sees the same optional choice.

## Who pays and how the money moves

A shelter could include an anniversary link in an existing opt-in reminder. A gift creates a conditional pledge. Once the window closes, the shelter reconciles verified admissions and sends a hosted payment link for the matched amount only. The processor settles directly with the shelter. Any failed or abandoned payments remain unpaid in the accounts. No one stores card details here.

For a pilot, require verified shelters, one-use links, request limits and duplicate checks on admission IDs. Keep a dated consent record, reject changes after settlement and flag late edits or abnormal volume for review. Publish totals only. A dispute pauses payment. Never imply that a pending pledge is cash.

For 1,000 visitors a month, this single static page would serve roughly 85 MB uncompressed. On [Cloudflare Pages](https://developers.cloudflare.com/pages/functions/pricing/) the static requests cost RM 0. Inference costs RM 0. If 20 households pledge three shares each and 80% match, that is RM 384 before collection. Collect 85% and allow an illustrative 4% for processing and RM 30 monthly for messaging and administration. About RM 283 remains before staff time. These are assumptions. With zero participation the pilot loses its operating costs.

The first live test should compare the anniversary offer against an unrestricted donation link. Measure net settled funds per invited household, failed collections, opt-outs and staff minutes. Keep the simpler option if this one cannot earn its place.
