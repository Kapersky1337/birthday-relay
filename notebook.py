"""Generate and execute a portable, offline, standard-library Kaggle notebook."""
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
import json

notebook = {
    'nbformat':4, 'nbformat_minor':5,
    'metadata': {'kernelspec':{'display_name':'Python 3', 'name':'python3','language':'python'},
                 'language_info': {'name':'python','version':'3.11'}},
    'cells':[],
}
cells = notebook['cells']
environment = {'__name__':'__main__'}
execution = 0
expected = json.loads(Path("model.json").read_text())

def markdown(source):
    cells.append({'id':'note-'+str(len(cells)), 'cell_type':'markdown','metadata':{},
                  'source':source.strip().splitlines(True)})

def code(source):
    global execution
    execution += 1
    out = StringIO()
    src = source.strip()
    with redirect_stdout(out):
        exec(compile(src,'notebook-cell-'+str(execution),'exec'), environment)
    outputs = []
    if out.getvalue():
        outputs = [{'output_type':'stream','name':'stdout','text':out.getvalue().splitlines(True)}]
    cells.append({'cell_type':'code','source':src.splitlines(True),'metadata':{},'id':'code-'+str(execution),
                  'execution_count':execution,'outputs':outputs})

markdown("""# Birthday Relay
### Zeel Patel · A shelter funding experiment

An adoption anniversary occupies one date. Shelter intakes do not. Could asking for six more days of permission place otherwise idle pledges?

Sections 2 to 6 test the forecast and the permission on two public archives. Section 7 repeats the test at a rescue with one arrival every two days. Section 8 sets running cost against funds. The appendices hold an earlier exploratory analysis and the export the page is built from.

**Run all** with Python 3.10+ and no network or third-party dependencies. Embedded data are daily aggregate counts. The last cell writes the exact `model.json` object used to build the calendar and replay tool. All gifts are hypothetical. These results do not measure donations or animal outcomes.

## 1 · Data
Daily snapshots retrieved 26 December 2026. [Sonoma County Department of Health Services](https://data.sonomacounty.ca.gov/d/924a-vesw) contributes cat and dog admission counts in 2020 through November 2026 plus adoption outcomes by date in 2022–24. Counted rows agree with distinct impound numbers within each date. [City of Austin](https://data.austintexas.gov/d/wter-evkm) contributes cat and dog counts for 2017–24, counting each animal ID once per date. This removed 36 repeated or missing same-day IDs. The unit can recur on later dates. These sites have different recording conventions. No personal data or animal-level rows appear here.

A missing date means zero recorded intakes. It could reflect underreporting. The archived data may have revisions that were unavailable at forecast time. See `fetch.py` in the project for the exact aggregate queries and `protocol.md` for the ordering of design decisions.
""")
src = Path('analysis.py').read_text()
for name in ('counts','austin','adoptions'):
    src = src.replace(f'Path("{name}.json").read_text()',repr(Path(name+'.json').read_text().strip()))
helpers, run = src.split('if __name__ == "__main__":')
data, models = helpers.split('def probabilities')
code(data+'''
for name, sample in [("Sonoma", series),("Austin",austin)]:
    print(name, "year | recorded | zero days | peak")
    for year, counts in sample.items():
        print(year, sum(counts), counts.count(0), max(counts))
''')
markdown("""## 2 · Forecast where each share could help

For day `d`, let `N` be admissions and `x` be pledged shares. Then `E[min(N,x)]` equals the sum of `P(N ≥ k)` from `k = 1` to `x`. Extra slots have diminishing returns, so taking the largest probabilities across all dates maximizes the fitted expected number of one-day matches. This says nothing about optimal targeting with multiple eligible dates. It also assumes all target slots fill.

Each held-out year uses only the prior three complete years to fit the model. For a weekday in a given month, weight its historical observations from that month and both neighbors at 75% and the full history at 25%. Compare an even schedule and a month-only model with the same shrinkage. The deterministic tie-breaker spreads slots across dates.

## 3 · A donor's last permitted date is binding

Within a date, every intake earns exactly `matched / arrivals` credits, with a maximum of one. Cash is pooled at the shelter. There is no fractional cash transfer per animal. Across dates, use the available share expiring soonest. An exchange argument establishes optimality. If an optimal schedule uses another eligible share today, exchange it with the first expiring share. The other share remains eligible for the displaced later date. When no share is used today, moving a later match to today or filling an idle slot cannot lower total matches. Repeat through the horizon.

For an independent check, mark some dates. A valid number of matches can never exceed all intake slots on marked dates plus all pledges allowed to touch any unmarked date. This upper bound requires no knowledge of how assignments were chosen. Starting with unused shares and following alternating paths yields a set of marked dates. Check the actual matches against the upper bound and against exhaustive assignment for tiny instances.
""")
code('def probabilities'+models+'\nverify()')
markdown("""## 4 · Rolling tests, sensitivity and forecast error

The 2,400-share scenario reflects annual totals already seen when choosing the budget. The primary test years are 2023–25. January–November 2026 is a separate abbreviated test. Its budget scales by days observed and permissions stop on 30 November. MAE is the mean absolute error of expected intake. RPS is the ranked probability score across count thresholds. Both are lower when forecasts are better.

At 25%, 50% and 75% permission, sample a fixed fraction of individual shares without replacement 100 times per year. The range measures variation in who opts in under this assumption. It is not a confidence interval on actual donations.
""")
code("""results = study()
summarize(results)
evidence = prove()
for p in evidence:
    marked = set(p["days"])
    arrivals = sum(p["actual"][d] for d in marked)
    other = sum(n for i,n in enumerate(p["plan"])
                if any(d not in marked for d in range(i,min(i+7,len(p["plan"])))))
    assert arrivals+other == sum(p["matched"]) == p["bound"]
    print(p["year"], "marked arrivals",arrivals,"other allowed shares",other,"maximum",p["bound"])""")
markdown("""The Sonoma weekday model matched 5,411 of 7,200 shares on the original dates and 6,954 with full weekly consent. A simple even calendar with the same permission matched 6,805 and month-only matched 6,943. Year by year the month average was ahead in three of the four test periods, 2023, 2025 and January to November 2026. The weekday model's lead of 11 comes from 2024 alone. Compared with the weekday model, replacing the calendar algorithm with an even one costs 149 weekly matches. Removing six days of permission costs 1,543. The budget sensitivity and the 2026 row show cases where calendar sophistication buys little or loses.

## 5 · Change sites, change the budget rule

For both sites use the rounded average of the prior three annual totals. No test-year data determine the budget. Repeat in Austin over all five complete years, including the pandemic discontinuity. The unconstrained annual pool is the upper limit before date restrictions.
""")
code('secondary = replicate()')
markdown("""In Austin, the weekday forecast achieved 46,843 same-day matches vs 45,111 on even dates. Give both seven days and the even schedule wins by 19. Calendar sophistication can matter less than honest permission design. Notice how many pledges would have gone unused in 2020 due to the sudden drop in admissions.

## 6 · Try real anniversary dates instead of a sold-out calendar

For each 2022–24 Sonoma adoption record, use the exact day and month next year. One leap-day adoption has no matching date. Treat records as possible occasions, not distinct donors. At each return rate, independently select each occasion, request three shares, compare a strict cap at the modeled date target to a soft suggestion, and repeat 100 times. All donors permit the extension in the flexible column. This exploratory test came after the main experiment.
""")
code('observed = anniversaries(evidence)')
markdown("""At 10% participation, the unrestricted-by-target version matched 500.90 shares on average with weekly consent, versus 463.78 with hard target caps and 396.11 without an extension. This is why the product uses targets as prompts. No assumed return rate is a measured response. Real adoption reminders and unrestricted giving require controlled comparisons before rollout.

## 7 · A rescue with one arrival every two days

Both archives are busy shelters. Many rescuers and small shelters see far fewer animals. SPCA Selangor's 2024 annual review reports 191 animals brought in, about one every two days. Keep each Sonoma arrival with probability 0.07, with a fixed seed, to make a shelter of that size. Forecast 2023, 2024 and 2025 from the three thinned years before each. Then place one three-share gift on every date in turn, alone.

`day_forecast` and `day_seen` are the forecast and observed chance that at least one animal arrives on the date. `week_*` is the same for the date plus six days, treating days as independent. Each Brier score is set against two plain rules: `*_base`, the share of days with an arrival in the prior three years, and `*_recent`, the same share over the last 180 days only. `used_day` and `used_week` are the share of the gift matched to an arrival. The run is then repeated for 100 other random thinnings.

Limits: the thinning is synthetic. It keeps Sonoma's seasons, which a real small rescue may not share. It also breaks up litters, so real weeks may be emptier than these.
""")
code('small = small_shelter()')
markdown("""At this size the weekday model keeps a little skill on the day. It beat the base rate in 270 of the 300 tests and the last-180-days rate in 225. It also ran low in each year shown, 0.24 to 0.32 against 0.34 to 0.39 seen, because intake was rising and the model looks back three years. For the week it has no skill. The weekly odds built from it beat the base rate in 156 of 300 tests, a coin flip, and lost to the last-180-days rate in 214. So the page keeps the weekday model for the odds on the day, and at a shelter with under one arrival a day it takes the odds within the week from the plain recent rate.

What matters more to a donor's money is the window. A lone one-day gift used 14% to 17% of its shares across the 100 thinnings. With six more days it used 73% to 85%. The page therefore ticks the seven-day window by default below one arrival a day and shows both odds.

## 8 · What it costs to run, against what it might raise

There is no model to run at request time. The forecast is a table built in the visitor's browser. The costs are the bank's fee, email and hosting. Prices are published ones: Stripe Malaysia's standard rates from 1 February 2027, Amazon SES and Cloudflare, with US$1 at RM 4.18. Take-up, gift size and how many donors ask for money back are assumptions with no evidence behind them yet, so they are shown as three cases. Amounts are in sen, for 1,000 adopters invited in one month. The page computes the same table in `src/cost.ts`, and a test pins both to the same totals.
""")
code('money = costs()')
markdown("""Per 1,000 invitations the shelter keeps about RM 73, RM 445 or RM 1,929. But every adopter has one anniversary a year, so a year of invitations equals the number of past adopters. One year of homes found at SPCA Selangor, 187 in 2024, would bring about RM 83 a year in the middle case, and would lose money if it paid for hosting. All 89,000 adoptions that PetFinder.my reports, invited once a year, would bring about RM 8,100, RM 39,600 or RM 171,700 a year. This is a feature for a platform that holds many adopters. It is not worth a small shelter's time on its own.

The forecast also moves little money. With the default choice, unmatched shares go to the shelter's general care, so the shelter receives the same amount whether or not a share matches. Matching changes the payout only for donors who ask for unmatched shares back.

## Appendix A · What does one more match cost in consent?

This exploratory analysis follows the two main tests. Treat each pledged share as a separate unit. In hindsight, a same-day assignment costs zero permissions and any of the next six days costs one. Each date has a supply of pledges and a separate capacity equal to its intake count. Start with all possible same-day matches. A path in the residual network can shift one or more earlier assignments, freeing one unit of cost when it undoes a later match. Successive shortest augmenting paths give the minimum cost at each total. No match crosses a year boundary.

A second comparison permits exactly a quarter of available shares, rounded down each year. Rank slots using only the previous three years, with the smallest forecast chance of matching today first. Compare to 100 equal-size uniform draws per year, using the same records for all methods. Each selected slot is assumed to consent. These comparisons cannot predict actual responses.
""")
code("""consent = cost_curve(evidence)
quarter = permission_test()
relay = final_relay(evidence)
for day,old,new in relay:
    print(day,old,new)
prices = sorted(c for group in consent.values() for c,n in group for _ in range(n))
assert (len(prices),prices.count(0),prices.count(1),sum(prices),max(prices))==(6954,5411,1195,2748,27)
for site in ('Sonoma','Austin'):
    rows = [q for q in quarter if q['site']==site]
    print(site, {k:round(sum(q[k] for q in rows),2) for k in ('extended','locked','ranked','random','full')})""")
markdown("""Even perfect knowledge of the year's arrivals cannot reach all 6,954 matches with only 1,543 extensions. The minimum is 2,748. The first 1,195 extra matches need just one extension each. Preserving the maximum possible same-day total therefore caps matches at 6,606. The last match takes 27 more permissions. Respecting a preferred date can be worth more than that single match.

The 2023 optimum moves 28 shares compared with the preceding optimum. The printed rows give the pledged day, previous assignment (None means unused) and new assignment, counting 1 January as zero. All the resulting matches occur within six days of each pledge. Across the whole chain, an unused 26 February share enters and one more arrival day slot is filled on 14 July.

## Appendix B · Independently bound every incremental price

For each allowed date pair, check that gamma minus the supply and intake prices does not exceed the cost of the assignment. Summing yields a lower bound on the necessary permissions. The calculated assignment attains it. This check uses integers. The final certificate also verifies that earliest expiry first achieves the maximum with the stated permissions.
""")
verifier=Path('certify.py').read_text()
code(verifier[verifier.index("def prices"):verifier.index("if __name__")].replace("def verify(","def verify_prices(")+r"""
witness = {str(d["year"]):verify_prices(d,consent[str(d["year"])]) for d in evidence[:3]}
Path("permission-certificate.json").write_text(json.dumps(witness,separators=(",",":"))+"\n")""")
markdown("""## Appendix C · Export the 2027 recommendation table and checks

The page's default calendar uses the last three complete years, 2023–25. The browser rebuilds the same table from daily counts with no model API, and a test checks that it reproduces this export exactly. Payments on the page are test-mode only. No real money moves.
""")
code("""payload = dict(days=forecast(), results=results, secondary=secondary, proof=evidence, anniversaries=observed, consent=consent, quarter=quarter, relay=relay)
assert sum(d["slots"] for d in payload["days"]) == 2400
Path("model.json").write_text(json.dumps(payload,separators=(",",":"))+"\\n")
print(payload["days"][168])""")
output = Path("Birthday-Relay.ipynb")
assert expected == environment["payload"]
output.write_text(json.dumps(notebook,indent=1,ensure_ascii=False)+'\n')
print(f"Ran {execution} code cells. Model parity passed.")
