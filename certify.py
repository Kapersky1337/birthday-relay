"""Verify every marginal cost interval. Save a compact witness at full coverage."""
import heapq
import json
from pathlib import Path
from analysis import solve
HERE=Path(__file__).resolve().parent


def prices(plan, actual, flow, gamma, count, cost):
    # If u_i,v_j >= 0 and gamma-u_i-v_j <= 1[i!=j], every matching
    # of M shares needs at least gamma*M - plan.u - actual.v extensions.
    n = len(plan)
    used = [sum(flow[i][j-i] for i in range(max(0,j-6),j+1)) for j in range(n)]
    assert all(0<=m<=a for m,a in zip(used,actual))
    assert all(sum(row)<=p and min(row)>=0 for row,p in zip(flow,plan))
    assert sum(used)==count and sum(sum(row[1:]) for row in flow)==cost
    # Propagate tight constraints on used arcs, with zero price for spare capacity.
    d = [gamma if m<a else 0 for m,a in zip(used,actual)]
    u = [0]*n
    for _ in range(2*n):
        prior = d.copy()
        for i in range(n):
            js = range(i,min(n,i+7))
            u[i] = max(d[j]-int(i!=j) for j in js)
            for j in js:
                if flow[i][j-i]:
                    d[j] = max(d[j],u[i]+int(i!=j))
        if d==prior:
            break
    v = [gamma-x for x in d]
    assert min(u+v)>=0
    assert all(gamma-u[i]-v[j] <= (i!=j)
               for i in range(n) for j in range(i,min(n,i+7)))
    penalty = sum(a*b for a,b in zip(u,plan))+sum(a*b for a,b in zip(v,actual))
    assert gamma*count-penalty==cost
    return u,v


def verify(data, segments):
    p,a = data["plan"],data["actual"]
    n = len(a)
    assert sum(p)==2400 and len(p)==n
    count = cost = 0
    expected = {}
    for price,length in segments:
        assert price>=0 and length>0
        if price:
            expected[price] = (count,cost)
        count += length
        cost += price*length
    assert segments[0]==[0,sum(map(min,p,a))]
    assert count==data["bound"]
    # Check the existing maximum-match upper bound without relying on the solver.
    marked = set(data["days"])
    assert sum(a[i] for i in marked) + sum(p[i] for i in range(n)
            if any(j not in marked for j in range(i,min(i+7,n)))) == count

    def check(flow, gamma, start, spent):
        assert expected.pop(gamma)==(start,spent)
        prices(p,a,flow,gamma,start,spent)

    costs, flow = solve(p,a,check)
    assert not expected
    assert costs == [price for price,length in segments for _ in range(length)]
    gamma = costs[-1]
    u,v = prices(p,a,flow,gamma,count,cost)
    permits = [sum(row[1:]) for row in flow]
    # Replay under actual earliest-deadline rules using only the permit counts.
    matched = 0
    pending = []
    for i,(slots,capacity,extra) in enumerate(zip(p,a,permits)):
        assert 0<=extra<=slots
        for k in range(slots):
            heapq.heappush(pending, min(n-1,i+6*(k<extra)))
        while pending and pending[0]<i:
            heapq.heappop(pending)
        for _ in range(min(len(pending),capacity)):
            heapq.heappop(pending)
            matched += 1
    assert matched==count and sum(permits)==cost
    print(data['year'],len(segments),'segments verified,',count,'matches,',cost,'permissions.')
    return dict(extensions=permits,gamma=gamma,u=u,v=v)


if __name__=="__main__":
    if not __debug__:
        raise SystemExit("Run without -O for checked results")
    model = json.loads((HERE/"model.json").read_text())
    curves = model["consent"]
    out = {str(d["year"]):verify(d,curves[str(d["year"])]) for d in model["proof"][:3]}
    (HERE/"permission-certificate.json").write_text(json.dumps(out,separators=(",",":"))+"\n")
