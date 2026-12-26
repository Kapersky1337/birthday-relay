"""Optional refresh of daily counts. Stop on duplicates or revisions."""
import json
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path

endpoint = "https://data.sonomacounty.ca.gov/resource/924a-vesw.json"
query = {
    "$select": "intake_date,count(*) as n,count(distinct impound_number) as imp",
    "$where": "type in ('CAT','DOG') AND intake_date >= '2020-01-01T00:00:00.000' AND intake_date < '2026-12-01T00:00:00.000'",
    "$group": "intake_date",
    "$order": "intake_date",
    "$limit": 50000,
}
url = endpoint + "?" + urllib.parse.urlencode(query)
with urllib.request.urlopen(url, timeout=30) as reply:
    rows = json.load(reply)
counts = {}
for row in rows:
    day = date.fromisoformat(row["intake_date"][:10])
    assert day not in counts and int(row["n"]) == int(row["imp"])
    assert row["intake_date"].endswith("T00:00:00.000")
    counts[day] = int(row["n"])
assert len(counts) > 1000 and max(counts) >= date(2026, 11, 28)
by_year = {}
for year in range(2020, 2027):
    start = date(year, 1, 1)
    end = min(date(year+1, 1, 1), date(2026, 12, 1))
    series = [counts.get(start + timedelta(days=i), 0) for i in range((end-start).days)]
    by_year[str(year)] = series
    print(year, len(series), sum(series), series.count(0), max(series))
p = Path("counts.json")
if p.exists() and json.loads(p.read_text()) != by_year:
    raise ValueError("Data have been revised. Keep original counts for reproduction.")
p.write_text(json.dumps(by_year, separators=(',', ':')) + '\n')

endpoint = "https://data.austintexas.gov/resource/wter-evkm.json"
query = {
    "$select": "date_trunc_ymd(datetime) as day,count(*) as n,count(distinct animal_id) as ids",
    "$where": "animal_type in ('Cat','Dog') AND datetime >= '2017-01-01T00:00:00.000' AND datetime < '2025-01-01T00:00:00.000'",
    "$group": "date_trunc_ymd(datetime)",
    "$order": "date_trunc_ymd(datetime)",
    "$limit": 50000,
}
url = endpoint + "?" + urllib.parse.urlencode(query)
with urllib.request.urlopen(url, timeout=45) as reply:
    rows = json.load(reply)
counts = {}
for row in rows:
    day = date.fromisoformat(row["day"][:10])
    assert day not in counts and int(row["n"]) >= int(row["ids"])
    counts[day] = int(row["ids"])
assert len(counts) > 2500 and max(counts) >= date(2024, 12, 28)
by_year = {}
print("Austin. Dropped repeated or missing same-day IDs", sum(int(r["n"])-int(r["ids"]) for r in rows))
for year in range(2017,2025):
    start = date(year, 1, 1)
    end = date(year+1, 1, 1)
    observed = [counts.get(start + timedelta(days=i), 0) for i in range((end-start).days)]
    by_year[str(year)] = observed
    print(year, len(observed), sum(observed), observed.count(0), max(observed))
p = Path("austin.json")
if p.exists() and json.loads(p.read_text()) != by_year:
    raise ValueError("Data have been revised. Keep original counts for reproduction.")
p.write_text(json.dumps(by_year, separators=(',', ':')) + '\n')

endpoint = "https://data.sonomacounty.ca.gov/resource/924a-vesw.json"
query = {
    "$select": "outcome_date,count(*) as n,count(distinct impound_number) as imp",
    "$where": "type in ('CAT','DOG') AND outcome_type='ADOPTION' AND outcome_date >= '2022-01-01T00:00:00.000' AND outcome_date < '2025-01-01T00:00:00.000'",
    "$group": "outcome_date",
    "$order": "outcome_date",
    "$limit": 50000,
}
url = endpoint + "?" + urllib.parse.urlencode(query)
with urllib.request.urlopen(url, timeout=45) as reply:
    rows = json.load(reply)
counts = {}
for row in rows:
    day = date.fromisoformat(row["outcome_date"][:10])
    assert day not in counts and int(row["n"]) == int(row["imp"])
    counts[day] = int(row["n"])
assert len(counts) > 250 and max(counts) >= date(2024, 12, 15)
p = Path("adoptions.json")
res = {d.isoformat(): v for d, v in sorted(counts.items())}
if p.exists() and json.loads(p.read_text()) != res:
    raise ValueError("Data have been revised. Keep original counts for reproduction.")
p.write_text(json.dumps(res, separators=(',', ':')) + '\n')
print("Adoptions", len(counts), sum(counts.values()), counts.get(date(2024,2,29), 0))
