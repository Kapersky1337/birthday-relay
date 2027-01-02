/**
 * The arrival forecast, in the browser. A line-for-line port of curves() and targets() in analysis.py,
 * so a shelter can paste its own daily counts and get its own calendar with no server.
 */
export interface Day { date: string; slots: number; mean: number; any: number }
export interface Sample { start: string; counts: number[] }
export type Parsed = { ok: true; start: string; counts: number[]; perDay: number } | { ok: false; message: string }

const DAY = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** Chance of at least k arrivals, at index k-1. */
function survival(history: number[]): number[] {
  const most = Math.max(0, ...history)
  const tally = new Array<number>(most + 1).fill(0)
  for (const n of history) tally[n]++
  const curve: number[] = []
  let remaining = history.length
  for (let k = 1; k <= most; k++) {
    remaining -= tally[k - 1]
    curve.push(remaining / history.length)
  }
  return curve
}

const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a

export function forecast(history: Sample, year: number, budget: number): Day[] {
  const first = Date.parse(history.start + 'T00:00:00Z')
  const raw = history.counts.map((n, i) => {
    const d = new Date(first + i * DAY)
    return { month: d.getUTCMonth(), weekday: d.getUTCDay(), n }
  })
  const pooled = survival(raw.map(r => r.n))
  const cache = new Map<number, number[]>()
  const profile = (month: number, weekday: number) => {
    const key = month * 7 + weekday
    let hit = cache.get(key)
    if (!hit) {
      const local = survival(raw.filter(r => [0, 1, 11].includes((r.month - month + 12) % 12) && r.weekday === weekday).map(r => r.n))
      hit = pooled.map((v, i) => 0.25 * v + 0.75 * (i < local.length ? local[i] : 0))
      cache.set(key, hit)
    }
    return hit
  }
  const start = Date.UTC(year, 0, 1)
  const length = Math.round((Date.UTC(year + 1, 0, 1) - start) / DAY)
  const prob = Array.from({ length }, (_, i) => {
    const d = new Date(start + i * DAY)
    return profile(d.getUTCMonth(), d.getUTCDay())
  })
  let step = 137
  while (gcd(step, length) !== 1) step++
  const slots = prob.flatMap((p, i) => p.map((v, k) => ({ v, k, order: (i * step) % length, i })))
    .sort((a, b) => b.v - a.v || a.k - b.k || a.order - b.order || a.i - b.i)
  const result = new Array<number>(length).fill(0)
  for (const s of slots.slice(0, Math.min(budget, slots.length))) result[s.i]++
  return prob.map((p, i) => ({
    date: iso(start + i * DAY), slots: result[i],
    mean: p.reduce((a, b) => a + b, 0), any: p[0] ?? 0
  }))
}

/** Daily counts pasted as "2024-03-14, 5" lines. Missing dates inside the range count as zero. */
export function parse(text: string): Parsed {
  const seen = new Map<number, number>()
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line || (i === 0 && !/^\d/.test(line))) continue
    const cells = line.split(/[,;\t]/).map(c => c.trim().replace(/^"(.*)"$/, '$1').trim())
    const at = Date.parse(cells[0] + 'T00:00:00Z')
    if (cells.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(cells[0]) || Number.isNaN(at) || iso(at) !== cells[0])
      return { ok: false, message: `Line ${i + 1}: write the date as year-month-day, like 2026-03-14, then a comma and a count.` }
    if (!/^\d{1,4}$/.test(cells[1])) return { ok: false, message: `Line ${i + 1}: the count must be a whole number from 0 to 9999.` }
    seen.set(at, (seen.get(at) ?? 0) + Number(cells[1]))
  }
  if (!seen.size) return { ok: false, message: 'Paste one line per day: a date, a comma, the number of arrivals.' }
  const last = Math.max(...seen.keys())
  const first = Math.max(Math.min(...seen.keys()), last - 1095 * DAY)
  const days = Math.round((last - first) / DAY) + 1
  if (days < 365) return { ok: false, message: `These records cover ${days} days. A calendar needs at least one full year, so that every season is seen once.` }
  if (seen.size < 30) return { ok: false, message: `Only ${seen.size} ${seen.size === 1 ? 'day is' : 'days are'} listed. A calendar needs at least 30 lines. List every day you have, with 0 for days without arrivals.` }
  const counts = Array.from({ length: days }, (_, i) => seen.get(first + i * DAY) ?? 0)
  const total = counts.reduce((a, b) => a + b, 0)
  if (!total) return { ok: false, message: 'These records show no arrivals at all.' }
  return { ok: true, start: iso(first), counts, perDay: total / days }
}

export const yearly = (sample: Sample) => Math.round(sample.counts.reduce((a, b) => a + b, 0) * 365 / sample.counts.length)

/** Chance that at least one animal arrives on some day from index a to index b, treating days as independent. */
export function chance(days: Day[], a: number, b: number): number {
  let none = 1
  for (let i = a; i <= b; i++) none *= 1 - days[i].any
  return 1 - none
}

/** Share of the last 180 days of records with at least one arrival. */
export const recent = (sample: Sample) => sample.counts.slice(-180).filter(n => n > 0).length / Math.min(180, sample.counts.length)

/**
 * Odds of an arrival within a window of days. At a rescue with under one arrival a day the notebook's test found the
 * plain recent rate beat the weekday model for this, so the page uses whichever won there.
 */
export const within = (days: Day[], a: number, b: number, quiet: boolean, rate: number) =>
  quiet ? 1 - (1 - rate) ** (b - a + 1) : chance(days, a, b)

/** Keep each arrival with the given probability, with a fixed seed. Used only for the made-up small rescue. */
export function thin(sample: Sample, keep: number, seed: number): Sample {
  let state = seed >>> 0
  const next = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  return { start: sample.start, counts: sample.counts.map(n => { let k = 0; for (let i = 0; i < n; i++) if (next() < keep) k++; return k }) }
}

export const csv = (sample: Sample) => sample.counts
  .map((n, i) => iso(Date.parse(sample.start + 'T00:00:00Z') + i * DAY) + ',' + n).join('\n')
