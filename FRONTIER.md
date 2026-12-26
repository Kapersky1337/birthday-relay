# Why 1,543 extra matches require 2,748 permissions

A six-day extension can move a share into an empty slot. It can also start a chain. Imagine one pledge on day 1 and one on day 7, with intakes on days 7 and 13. Without extensions the day 7 share matches. To cover both intakes, day 1 must move to day 7 and day 7 to day 13. One extra match requires two permissions.

The table uses the weekday targets in the Sonoma replay, with 2,400 hypothetical shares per year. Permissions count **individual shares**, even if a donor promises several. Every window ends by 31 December.

| Year | Original date | Maximum with no displaced matches | Maximum with permission | Minimum permissions at maximum |
|---|---:|---:|---:|---:|
| 2023 | 1,735 | 2,131 | 2,260 | 1,113 |
| 2024 | 1,804 | 2,198 | 2,325 | 907 |
| 2025 | 1,872 | 2,277 | 2,369 | 728 |
| All three | 5,411 | 6,606 | 6,954 | 2,748 |

At maximum coverage, at most 4,206 matches can stay on their chosen dates. That displaces 1,205 same-day matches to make room for 1,543 more in total. Even placing exactly 1,543 permissions optimally across the three calendars allows just 6,768 matches.

These are hindsight limits with every intake and pledge known. They do not predict which donors will volunteer, how many will complete payment or whom to ask. Sharing a permission budget across years changes how the total is allocated. No match crosses a year boundary.

## How to check

In the same directory as the model export, run the following with standard Python 3.

```sh
python3 -B analysis.py
python3 -B certify.py
```

The consent field of [model.json](model.json) stores each year's curve as pairs of incremental permission cost and number of consecutive matches at that cost, starting with the zero-cost matches. To pool the calendars, take the cheapest outstanding increment from any year while it fits the remaining budget.

The solver begins by pairing as many same-day shares as possible. It repeatedly finds a cheapest augmenting path. A later match costs one permission and reversing an existing later match frees one. All flows are integers. A schedule using M matches and E later matches needs E extensions, since all other shares may remain restricted.

[permission-certificate.json](permission-certificate.json) supplies one witness per year at maximum coverage. Replay the model's plan granting only the listed daily extensions, always matching the earliest expiry first. This attains the reported maximum. The model's marked-date bound rules out more matches.

To rule out fewer permissions, use the nonnegative daily prices u and v in the file. For each permitted pair of days i and j with i ≤ j ≤ i + 6, verify that gamma − u[i] − v[j] is at most zero on the same date and at most one otherwise. Sum this inequality over any M matched pairs. No date can exceed its pledge or intake count. Thus at least

    gamma × M − sum(u × daily pledges) − sum(v × daily intakes)

permissions are needed. This integer lower bound equals the witness cost. The checker also derives a tight bound at the beginning of every positive-cost segment with gamma equal to the segment's slope. Each bound stays tight through its segment. The zero-cost segment follows directly from the same-day capacity.

## A 138-day chain of six-day choices

Look at the relay field in model.json. The final augmentation in 2023 adds one match to an assignment with the smallest possible extension count for 2,259 matches. Each triple gives a pledge date, the previous assignment and the new assignment. Dates count from zero on 1 January. Null means unused.

In this particular solution, a previously unused share on 26 February moves to 4 March. The share that had been matched on 4 March moves to 10 March, and the rearrangement continues. Every new date is within six days of its own pledge. The final share, pledged on 8 July, moves to 14 July. All 28 changed shares end up on later dates. One already had later permission, which makes 27 net additional permissions. Other optimal assignments may differ. The minimum cost is an invariant of these calendars.

This is a comparison between two possible schedules made with all dates known. Nobody changes a settled gift. The live policy would only use pre-authorized shares and would respect completed payments.
