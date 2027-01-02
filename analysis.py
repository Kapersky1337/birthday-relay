"""Birthday Relay · Zeel Patel · Python 3.10+ standard library."""
from datetime import date, timedelta
from itertools import product, groupby
from collections import Counter, deque
from functools import lru_cache
import heapq
import json
import math
import random
from pathlib import Path

series = {int(k): v for k, v in json.loads(Path("counts.json").read_text()).items()}

austin = {int(k): v for k, v in json.loads(Path("austin.json").read_text()).items()}

def calendar(y):
    first = date(y, 1, 1)
    return [first + timedelta(days=d) for d in range((date(y+1, 1, 1)-first).days)]

def probabilities(history):
    """Survival curve, at index k-1, of observing at least k records."""
    counts = Counter(history)
    n = len(history)
    assert n > 0
    remaining = n
    curve = []
    for k in range(1, max(history)+1):
        remaining -= counts[k-1]
        curve.append(remaining/n)
    return curve

def curves(y, prior, model, source=series):
    assert max(prior) < y
    for p in prior:
        assert len(source[p]) == len(calendar(p))
    raw = [(d, n) for p in prior for d, n in zip(calendar(p), source[p])]
    pooled = probabilities([n for _, n in raw])
    @lru_cache(None)
    def profile(month, weekday):
        if model == "flat":
            return pooled
        if model == "month":
            local = [n for d, n in raw if month == d.month]
        elif model == "weekday":
            local = [n for d, n in raw if (d.month-month) % 12 in {0, 1, 11}
                     and d.weekday() == weekday]
        else:
            raise ValueError(model)
        local_p = probabilities(local)
        return [0.25*v + 0.75*(local_p[i] if i < len(local_p) else 0)
                for i, v in enumerate(pooled)]
    return [profile(d.month, d.weekday()) for d in calendar(y)]

def targets(prob, budget):
    """The kth slot contributes Pr(count>=k). Marginal utility never increases."""
    N = len(prob)
    assert all(all(0 <= a <= 1 and a >= b for a, b in zip(p, p[1:])) for p in prob)
    step = next(k for k in range(137, 256) if math.gcd(k, N) == 1)
    slots = sorted((-v, k, (i*step) % N, i) for i, p in enumerate(prob)
                   for k, v in enumerate(p, 1))
    if budget > len(slots):
        raise ValueError("More slots than observed demand can support")
    result = [0]*N
    for _, _, _, i in slots[:budget]:
        result[i] += 1
    assert sum(result) == budget
    return result

def match(actual, plan, flexible, extra=6):
    """Earliest deadline first. Flexible shares can expire at period end."""
    assert len(plan) == len(actual) == len(flexible)
    queue = []
    daily = []
    for i, (count, capacity, f) in enumerate(zip(actual, plan, flexible)):
        assert isinstance(count, int) and count >= 0 and 0 <= f <= capacity
        while queue and queue[0] < i:
            heapq.heappop(queue)
        for j in range(capacity):
            heapq.heappush(queue, min(i + extra*(j < f), len(plan)-1))
        today = min(count, len(queue))
        for _ in range(today):
            heapq.heappop(queue)
        daily.append(today)
    return daily

def exhaustive(actual, plan, flexible, extra=1):
    """Try every one-to-one assignment including a skip for each share."""
    times = tuple(i for i, n in enumerate(actual) for _ in range(n))
    windows = [(i, i + extra*(j < flexible[i])) for i, n in enumerate(plan) for j in range(n)]
    @lru_cache(None)
    def optimum(j, remaining):
        if j == len(windows):
            return 0
        a, b = windows[j]
        best = optimum(j+1, remaining)
        for k, t in enumerate(remaining):
            if a <= t <= b:
                best = max(best, 1 + optimum(j+1, remaining[:k]+remaining[k+1:]))
        return best
    return optimum(0, times)

def verify():
    count = 0
    for state in product(range(3), repeat=3):
        plan = [int(s > 0) for s in state]
        flexible = [int(s == 2) for s in state]
        for actual in product(range(3), repeat=3):
            assert certificate(actual, plan, flexible, 1)["bound"] == exhaustive(actual, plan, flexible)
            count += 1
    rng = random.Random(2026)
    for _ in range(300):
        n = rng.randint(2, 6)
        plan = [rng.randrange(3) for _ in range(n)]
        flexible = [rng.randint(0, k) for k in plan]
        actual = [rng.randrange(3) for _ in range(n)]
        extra = rng.choice((0, 1, 2, 6))
        assert certificate(actual, plan, flexible, extra)["bound"] == exhaustive(actual, plan, flexible, extra)
        count += 1
    print(f"Verified {count} cases against exhaustive assignment.")

def study():
    results = []
    for year in range(2023, 2027):
        actual = series[year]
        n = len(actual)
        for model in ("flat", "month", "weekday"):
            prob = curves(year, range(year-3, year), model)[:n]
            # The ranked probability score sums Brier scores over every count threshold.
            rps = sum(sum((v - (m >= k))**2 for k, v in enumerate(row, 1))
                      + max(0, m-len(row)) for row, m in zip(prob, actual))/n
            mae = sum(abs(sum(row)-m) for row, m in zip(prob, actual))/n
            for annual in (1800, 2400, 3000):
                budget = round(annual*n/len(calendar(year)))
                plan = targets(prob, budget)
                locked = sum(match(actual, plan, [0]*n))
                full = sum(match(actual, plan, plan))
                ceiling = min(budget, sum(actual))
                assert locked == sum(min(a,b) for a,b in zip(actual,plan))
                assert 0 <= locked <= full <= ceiling
                row = dict(year=year, model=model, annual=annual, budget=budget,
                           records=sum(actual), locked=locked, full=full, ceiling=ceiling,
                           mae=round(mae,3), rps=round(rps,3), extra=full-locked)
                if annual == 2400 and model == "weekday":
                    rng = random.Random(year)
                    days = [i for i, v in enumerate(plan) for _ in range(v)]
                    for fraction in (25, 50, 75):
                        scores = []
                        for _ in range(100):
                            opted = Counter(rng.sample(days, round(budget*fraction/100)))
                            scores.append(sum(match(actual,plan,[opted[i] for i in range(n)])))
                        row[str(fraction)] = [min(scores), sum(scores)/len(scores), max(scores)]
                results.append(row)
    return results

def forecast():
    prob = curves(2027, [2023, 2024, 2025], "weekday")
    return [dict(date=d.isoformat(), slots=n, mean=round(sum(p), 1))
            for d, n, p in zip(calendar(2027), targets(prob, 2400), prob)]

def summarize(results):
    print("Year Model    Pledged Records Locked Week Pool MAE RPS   50% mean")
    for r in results:
        if r["annual"] == 2400:
            print("{year} {model:7} {budget:7} {records:7} {locked:6} {full:4} {ceiling:4} {mae:.3f} {rps:.3f}".format(**r),
                  r.get("50", ["",""])[1])
    print("\nFull years only. Annual pledge budget, three-year totals, used locked, used with consent, difference")
    for b in (1800,2400,3000):
        for model in ("flat","month","weekday"):
            subset = [r for r in results if r["model"]==model and r["year"]<=2025 and r["annual"]==b]
            print(b, model, *(sum(r[k] for r in subset) for k in ("budget","locked","full","extra")))
    print("\nPartial consent sensitivity. Min, mean and max over 100 random draws per cell.")
    for r in results:
        if "50" in r:
            print(r["year"], [(p, r[p]) for p in ("25", "50", "75")])

def certificate(actual, plan, flexible, extra=6):
    """Independent upper bound. Charge some complete dates plus all shares
    with any allowed date outside those dates. Find a tight set by alternating paths.
    """
    assert len(actual) == len(plan) == len(flexible)
    pending = []
    assigned = [[] for _ in actual]
    unused = []
    n = len(actual)
    for i, count in enumerate(actual):
        while pending and pending[0][0] < i:
            unused.append(heapq.heappop(pending))
        for j in range(plan[i]):
            heapq.heappush(pending, (min(n-1, i+extra*(j<flexible[i])), i))
        for _ in range(min(count,len(pending))):
            assigned[i].append(heapq.heappop(pending))
    unused.extend(pending)
    seen = set()
    while unused:
        expiry, release = unused.pop()
        for d in range(release, expiry+1):
            if d not in seen:
                seen.add(d)
                unused.extend(assigned[d])
    # Verifier uses only the test inputs and the reported set of dates.
    bound = sum(actual[d] for d in seen)
    for i, val in enumerate(plan):
        if i not in seen:
            bound += val-flexible[i]
        if any(t not in seen for t in range(i,min(n,i+extra+1))):
            bound += flexible[i]
    assert bound == sum(match(actual,plan,flexible,extra))
    return {"days":sorted(seen), "bound":bound}

def replicate():
    secondary = []
    for site, source, years in (("Sonoma", series, range(2023,2026)), ("Austin", austin, range(2020,2025))):
        for y in years:
            prior = range(y-3, y)
            budget = round(sum(sum(source[i]) for i in prior)/3)
            a = source[y]
            data = {"site":site,"year":y,"records":sum(a),"budget":budget,"pool":min(sum(a),budget)}
            for model in ("flat","month","weekday"):
                p = targets(curves(y,prior,model,source),budget)
                locked = sum(match(a,p,[0]*len(a)))
                full = sum(match(a,p,p))
                assert certificate(a,p,p)["bound"] == full
                assert locked <= full <= data["pool"]
                data[model] = [locked,full]
            secondary.append(data)
    print("Secondary. Trailing three-year budgets. Each pair is locked, flexible.")
    for item in secondary:
        print(item)
    for site in ("Austin","Sonoma"):
        rows = [item for item in secondary if item["site"] == site]
        print(site, *(sum(r[k] for r in rows) for k in ("records","budget","pool")),
              [[sum(r[k][j] for r in rows) for j in (0,1)] for k in ("flat","month","weekday")])
    return secondary

def prove():
    evidence = []
    for year in range(2023, 2027):
        a = series[year]
        b = round(2400*len(a)/len(calendar(year)))
        p = targets(curves(year, range(year-3,year),"weekday")[:len(a)],b)
        cert = certificate(a,p,p)
        evidence.append(dict(year=year, plan=p, actual=a, matched=match(a,p,p), **cert))
    return evidence

def anniversaries(evidence):
    print("Possible anniversaries from Sonoma adoption records")
    anchors = json.loads(Path("adoptions.json").read_text())
    outcomes = []
    for percent in (10,50,100):
        rng = random.Random(3052+percent)
        trials = []
        for _ in range(100):
            totals = Counter()
            for p in evidence[:3]:
                a = p["actual"]
                options = [anchors.get(d.replace(year=d.year-1).isoformat(), 0)
                           if (d.month,d.day) != (2,29) else 0 for d in calendar(p["year"])]
                demand = [3*sum(rng.random() < percent/100 for _ in range(n)) for n in options]
                limited = [min(r,t) for r,t in zip(demand,p["plan"])]
                totals["opportunities"] += sum(options)
                totals["requested"] += sum(demand)
                totals["accepted"] += sum(limited)
                totals["capLocked"] += sum(match(a,limited,[0]*len(a)))
                totals["capFlex"] += sum(match(a,limited,limited))
                totals["openLocked"] += sum(match(a,demand,[0]*len(a)))
                totals["openFlex"] += sum(match(a,demand,demand))
            assert totals["openFlex"] >= totals["capFlex"] >= totals["capLocked"]
            assert totals["openFlex"] >= totals["openLocked"] >= totals["capLocked"]
            trials.append(totals)
        average = {k: sum(t[k] for t in trials)/len(trials) for k in trials[0]}
        print(percent, average)
        outcomes.append({"percent": percent, **average})
    return outcomes


def solve(plan, actual, audit=None):
    # The initial maximum zero-cost assignment fills each date locally.
    n = len(plan)
    flow = [[min(p,a)] + [0]*6 for p,a in zip(plan, actual)]
    spare = [max(0,p-a) for p,a in zip(plan, actual)]
    need = [max(0,a-p) for p,a in zip(plan, actual)]
    marginal = [0]*sum(row[0] for row in flow)
    while any(spare) and any(need):
        # Find a minimum-cost augmenting path. The reverse of an existing
        # later-day assignment costs -1 because removing it frees a permission.
        inf = 10*n
        dist = [inf]*(2*n)
        parent = [-1]*(2*n)
        queue = deque(i for i,v in enumerate(spare) if v)
        for i in queue:
            dist[i] = 0
        while queue:
            v = queue.popleft()
            if v < n:
                for j in range(v,min(n,v+7)):
                    cost = dist[v] + int(j != v)
                    if cost < dist[n+j]:
                        dist[n+j],parent[n+j] = cost,v
                        queue.append(n+j)
            else:
                j = v-n
                for i in range(max(j-6,0),j+1):
                    cost = dist[v] - int(i != j)
                    if flow[i][j-i] and cost < dist[i]:
                        dist[i],parent[i] = cost,v
                        queue.append(i)
        price,j = min((dist[n+j],j) for j,v in enumerate(need) if v)
        if price == inf:
            break
        assert not marginal or price >= marginal[-1]
        if audit and (not marginal or price != marginal[-1]):
            audit(flow,price,len(marginal),sum(marginal))
        path = []
        amount = need[j]
        end = j
        while True:
            i = parent[n+j]
            path.append((i,j,1))
            if parent[i] == -1:
                amount = min(amount,spare[i])
                break
            j = parent[i]-n
            path.append((i,j,-1))
            amount = min(amount,flow[i][j-i])
        assert amount > 0
        spare[i] -= amount
        need[end] -= amount
        for i,j,sign in path:
            flow[i][j-i] += sign*amount
        marginal.extend([price]*amount)
    assert sum(marginal)==sum(sum(row[1:]) for row in flow)
    return marginal,flow


def final_relay(evidence):
    # Difference between the last two optimum assignments in 2023.
    p=evidence[0]
    assert p["year"]==2023
    penultimate=[]
    def capture(flow, price, count, spent):
        if count==p["bound"]-1:
            penultimate.extend(row[:] for row in flow)
    cost,final=solve(p["plan"],p["actual"],capture)
    assert cost[-1]==27
    edits=[]
    for i,(a,b) in enumerate(zip(penultimate,final)):
        changes=[(i+k,new-old) for k,(old,new) in enumerate(zip(a,b)) if old!=new]
        if not changes:
            continue
        assert all(0<=d-i<=6 and abs(n)==1 for d,n in changes)
        src=[d for d,n in changes if n==-1]
        dst=[d for d,n in changes if n==1]
        assert len(dst)==1 and len(src)<=1
        edits.append([i,src[0] if src else None,dst[0]])
    assert len(edits)==28 and edits[0]==[56,None,62] and edits[-1]==[188,188,194]
    assert all(a[2]==b[1] for a,b in zip(edits,edits[1:]))
    assert sum((i!=new)-(old is not None and i!=old) for i,old,new in edits)==27
    return edits


def cost_curve(evidence):
    answer={}
    for row in evidence[:3]:
        costs, flow=solve(row['plan'],row['actual'])
        assert len(costs)==row['bound']
        assert all(sum(v)<=p for v,p in zip(flow,row['plan']))
        for j,cap in enumerate(row['actual']):
            assert sum(flow[i][j-i] for i in range(max(j-6,0),j+1))<=cap
        assert sum(map(sum,flow))==row['bound']
        assert all(min(v)>=0 for v in flow)
        assert costs==sorted(costs)
        compact=[[price,len(list(g))] for price,g in groupby(costs)]
        answer[str(row['year'])]=compact
        print(row['year'],'minimum extended',sum(costs),'same-day',len(costs)-sum(costs))
    return answer

def partial_plan(prob,plan,limit):
    """Offer extra time for the shares least likely to match on their original date."""
    n=len(plan)
    step=next(k for k in range(137,256) if math.gcd(k,n)==1)
    slots=sorted((prob[i][k],-k,(i*step)%n,i)
                 for i,count in enumerate(plan) for k in range(count))
    picked=Counter(row[-1] for row in slots[:limit])
    return [picked[i] for i in range(n)]

def permission_test():
    out=[]
    for site,source,years in [('Sonoma',series,range(2023,2026)),('Austin',austin,range(2020,2025))]:
        for year in years:
            prior=range(year-3,year)
            budget=2400 if site=='Sonoma' else round(sum(sum(source[i]) for i in prior)/3)
            prob=curves(year,prior,'weekday',source)
            plan=targets(prob,budget)
            limit=budget//4
            suggested=partial_plan(prob,plan,limit)
            assert sum(suggested)==limit
            assert all(0<=x<=n for x,n in zip(suggested,plan))
            actual=source[year]
            ranked=sum(match(actual,plan,suggested))
            assert certificate(actual,plan,suggested)['bound']==ranked
            eligible=[i for i,v in enumerate(plan) for _ in range(v)]
            rng=random.Random(4200+year)
            sampled=[]
            for _ in range(100):
                count=Counter(rng.sample(eligible,limit))
                sampled.append(sum(match(actual,plan,[count[i] for i in range(len(plan))])))
            locked=sum(match(actual,plan,[0]*len(plan)))
            full=sum(match(actual,plan,plan))
            assert locked<=min(sampled+[ranked])<=max(sampled+[ranked])<=full
            row=dict(site=site,year=year,extended=limit,locked=locked,full=full,ranked=ranked,
                     random=sum(sampled)/len(sampled),lowest=min(sampled),highest=max(sampled))
            print(row)
            out.append(row)
    return out


def small_shelter(keep=0.07, seed=2027, seeds=100):
    """Thin Sonoma to one arrival every two days and repeat the rolling test for a lone three-share gift."""
    def brier(forecast, seen):
        return sum((q-a)**2 for q, a in zip(forecast, seen))/len(seen)
    def run(seed):
        rng = random.Random(seed)
        thin = {y: [sum(rng.random() < keep for _ in range(n)) for n in v] for y, v in series.items()}
        rows = []
        for year in (2023, 2024, 2025):
            actual = thin[year]
            n = len(actual)
            prior = [c for p in range(year-3, year) for c in thin[p]]
            base = sum(c > 0 for c in prior)/len(prior)
            recent = sum(c > 0 for c in prior[-180:])/180
            day = [p[0] if p else 0.0 for p in curves(year, range(year-3, year), "weekday", thin)]
            span = [min(7, n-i) for i in range(n)]
            week = [1-math.prod(1-q for q in day[i:i+7]) for i in range(n)]
            seen_day = [int(a > 0) for a in actual]
            seen_week = [int(sum(actual[i:i+7]) > 0) for i in range(n)]
            rows.append(dict(
                year=year, per_day=round(sum(actual)/n, 3),
                day_forecast=round(sum(day)/n, 3), day_seen=round(sum(seen_day)/n, 3),
                week_forecast=round(sum(week)/n, 3), week_seen=round(sum(seen_week)/n, 3),
                brier=round(brier(day, seen_day), 4),
                brier_base=round(brier([base]*n, seen_day), 4),
                brier_recent=round(brier([recent]*n, seen_day), 4),
                week_brier=round(brier(week, seen_week), 4),
                week_brier_base=round(brier([1-(1-base)**k for k in span], seen_week), 4),
                week_brier_recent=round(brier([1-(1-recent)**k for k in span], seen_week), 4),
                used_day=round(sum(min(3, a) for a in actual)/(3*n), 3),
                used_week=round(sum(min(3, sum(actual[i:i+7])) for i in range(n))/(3*n), 3)))
        return rows
    rows = run(seed)
    for row in rows:
        print(row)
    spread = [run(k) for k in range(seeds)]
    mean = lambda key: [sum(r[key] for r in rows)/len(rows) for rows in spread]
    wins = lambda key, other: sum(r[key] < r[other] for rows in spread for r in rows)
    ranges = {key: (round(min(mean(key)), 3), round(max(mean(key)), 3)) for key in ("used_day", "used_week", "day_forecast", "day_seen")}
    cells = 3*seeds
    summary = dict(seeds=seeds, ranges=ranges,
                   day_beats_base=wins("brier", "brier_base"), day_beats_recent=wins("brier", "brier_recent"),
                   week_beats_base=wins("week_brier", "week_brier_base"), week_beats_recent=wins("week_brier", "week_brier_recent"),
                   cells=cells)
    print(f"{seeds} other thinnings, three test years each ({cells} tests):")
    for key, (low, high) in ranges.items():
        print(f"  {key}: {low} to {high}")
    print(f"  daily forecast beats the base rate in {summary['day_beats_base']} and the last-180-days rate in {summary['day_beats_recent']}")
    print(f"  weekly odds beat the base rate in {summary['week_beats_base']} and the last-180-days rate in {summary['week_beats_recent']}")
    return dict(rows=rows, summary=summary)

def costs(price=800, usd=4.18):
    """The page's cost table (src/cost.ts), in whole sen, for 1,000 invited adopters in one month. Then a year at two sizes."""
    half = lambda x: int(x+0.5)
    cases = [("Low", 5, 3, 0.3, 0.6, 170, 50, half(5*usd*100)), ("Middle", 20, 3, 0.2, 0.2, 130, 50, 0), ("High", 50, 5, 0.1, 0.1, 130, 50, 0)]
    table = []
    for name, gifts, shares, refund, unmatched, bp, fixed, hosting in cases:
        amount = shares*price
        fee = half(amount*bp/10000)+fixed
        gross, fees = gifts*amount, gifts*fee
        refunds = half(gifts*refund*shares*unmatched*(price-fee/shares))
        email = half((1000+2*gifts)/1000*0.10*usd*100)
        table.append(dict(name=name, gifts=gifts, gross=gross, fees=fees, refunds=refunds, email=email, hosting=hosting,
                          net=gross-fees-refunds-email-hosting))
    for row in table:
        print(row)
    assert [row["net"] for row in table] == [7335, 44482, 192905]
    # Every adopter has one anniversary a year, so a year of invitations equals the number of past adopters.
    year = {}
    for adopters, who in [(187, "one year of homes found at SPCA Selangor (2024)"), (89000, "all adoptions PetFinder.my reports")]:
        year[adopters] = [round((adopters/1000*(row["net"]+row["hosting"])-12*row["hosting"])/100) for row in table]
        print(f"{adopters:>6} adopters invited once, {who}: RM {year[adopters]} a year (low, middle, high)")
    return dict(table=table, year=year)

if __name__ == "__main__":
    verify()
    results = study()
    summarize(results)
    evidence = prove()
    payload = dict(days=forecast(), results=results, secondary=replicate(), proof=evidence, anniversaries=anniversaries(evidence), consent=cost_curve(evidence), quarter=permission_test(), relay=final_relay(evidence))
    Path("model.json").write_text(json.dumps(payload, separators=(',', ':'))+'\n')
