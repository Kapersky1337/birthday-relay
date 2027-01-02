import { cases, cost } from './cost.ts'
import { exact, fmt, get, make, put, select } from './app.ts'

type Model = 'flat' | 'month' | 'weekday'
interface Result {
  year: number; model: Model; annual: number; budget: number; records: number
  locked: number; full: number; ceiling: number; mae: number; '50'?: number[]
}
interface Secondary {
  site: string; year: number; budget: number; records: number; pool: number
  flat: number[]; month: number[]; weekday: number[]
}
interface Anniversary { percent: number; requested: number; capFlex: number; openLocked: number; openFlex: number }
declare const DATABASE: {
  results: Result[]; secondary: Secondary[]; anniversaries: Anniversary[]
}
const { results, secondary, anniversaries } = DATABASE
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const models: Model[] = ['flat', 'month', 'weekday']

function resetYears() {
  const austin = select('test').value === 'austin'
  const fixed = select('test').value === 'main'
  get('budgetLabel').hidden = !fixed
  const years = austin ? ['2020', '2021', '2022', '2023', '2024'] : ['2023', '2024', '2025']
  select('year').replaceChildren(new Option(austin ? '2020–24' : '2023–25', 'all'), ...years.map(y => new Option(y, y)))
  if (fixed) select('year').add(new Option('Jan–Nov 2026', '2026'))
  render()
}
function render() {
  const site = select('test').value
  const annual = Number(select('budget').value)
  const year = select('year').value
  const valid = (y: number) => year === 'all' ? y !== 2026 : y === Number(year)
  const fixed = site === 'main'
  const sub = secondary.filter(r => r.site.toLowerCase() === site && valid(r.year))
  const rows = results.filter(r => r.annual === annual && valid(r.year))
  const week = rows.filter(r => r.model === 'weekday')
  const budget = sum((fixed ? week : sub).map(r => r.budget))
  const records = sum((fixed ? week : sub).map(r => r.records))
  const val = (m: Model, flexible: boolean) => fixed
    ? sum(rows.filter(r => r.model === m).map(r => flexible ? r.full : r.locked))
    : sum(sub.map(r => r[m][Number(flexible)]))
  const pooled = fixed ? sum(week.map(r => r.ceiling)) : sum(sub.map(r => r.pool))
  const same = val('weekday', false)
  const full = val('weekday', true)
  const drawn: [string, number][] = [
    ['Even dates · one day', val('flat', false)],
    ['Weekday forecast · one day', same],
    ['Even dates · seven days', val('flat', true)],
    ['Month forecast · seven days', val('month', true)],
    ['Weekday forecast · seven days', full],
    ['No date rule at all', pooled]
  ]
  get('bars').replaceChildren(...drawn.map(([title, n], index) => {
    const line = make('div')
    const label = make('p', 'flex justify-between gap-3 items-center text-sm', title)
    label.append(make('span', 'font-bold tabular-nums', fmt(n)))
    const track = make('div', 'rounded-full mt-1 h-2 bg-white/15')
    const fill = make('div', 'rounded-full h-full ' + (index === 4 ? 'bg-[#f7d170]' : index === 5 ? 'bg-[#a8baae]' : 'bg-[#d9e8da]'))
    fill.style.width = (100 * n / budget) + '%'
    track.append(fill)
    line.append(label, track)
    return line
  }))
  put('difference', '+' + fmt(full - same))
  put('finding', 'more shares matched to an arrival when everyone allows six more days, using the same weekday forecast. Each is a gift that did what its donor asked.')
  const delta = full - val('flat', true)
  put('contrast', delta === 0 ? 'An even calendar tied the forecast with the same permission.'
    : `With seven-day permission, the weekday forecast matched ${fmt(Math.abs(delta))} ${delta > 0 ? 'more' : 'fewer'} than simply spreading gifts evenly.`)
  const mean = fixed && annual === 2400 ? Math.round(sum(week.map(r => r['50']?.[1] ?? 0))) : null
  put('sample', `${fmt(budget)} simulated shares · ${fmt(records)} recorded arrivals. ` +
    (mean ? `With only half the shares randomly extended, the weekday forecast averaged ${fmt(mean)} matches across 100 simulations per year. ` : '') +
    (year === '2026' ? 'The partial year uses a prorated budget.' : 'Each campaign closes on 31 December.'))
}

for (const r of anniversaries) {
  const row = make('tr')
  row.append(make('th', 'text-left py-2', r.percent + '%'),
    ...[r.requested, r.openLocked, r.openFlex, r.capFlex].map(n => make('td', '', fmt(Math.round(n)))))
  get('anniversary').append(row)
}

const base = results.filter(r => r.annual === 2400)
for (const year of [2023, 2024, 2025, 2026]) {
  const row = make('tr')
  row.append(make('th', 'text-left py-2', year === 2026 ? 'Jan–Nov 2026' : String(year)),
    ...models.map(m => make('td', '', (base.find(r => r.year === year && r.model === m)?.mae ?? 0).toFixed(2))))
  get('errors').append(row)
}
const periods = [...new Set(base.map(r => r.year))]
const monthWins = periods.filter(year => {
  const full = (m: Model) => base.find(r => r.year === year && r.model === m)?.full ?? 0
  return full('month') > full('weekday')
}).length
const fixedWeek = (m: Model) => sum(base.filter(r => r.model === m && r.year <= 2025).map(r => r.full))
const rolling = (site: string, m: Model) => sum(secondary.filter(r => r.site === site).map(r => r[m][1]))
put('miss-text', 'The weekday forecast predicts arrivals better than a flat or month average in every test year (table). ' +
  'That skill barely changes how many shares find an arrival once donors allow seven days. ' +
  `On the fixed Sonoma budget it matched ${fmt(fixedWeek('weekday'))} of 7,200 shares against ${fmt(fixedWeek('month'))} for a plain month average, ${fixedWeek('weekday') - fixedWeek('month')} more in total. ` +
  `Year by year the month average was ahead in ${monthWins} of ${periods.length} test periods. ` +
  `On the rolling Sonoma budget the month average won, ${fmt(rolling('Sonoma', 'month'))} to ${fmt(rolling('Sonoma', 'weekday'))}. ` +
  `In Austin an even calendar won by ${rolling('Austin', 'flat') - rolling('Austin', 'weekday')}. ` +
  'So the product gives the forecast two modest jobs: it suggests a number of shares, and it tells a donor the odds that an animal arrives on their date. ' +
  'It moves money only when a donor asks for unmatched shares back. The permission question does the rest.')
const table: [string, (c: ReturnType<typeof cost>, gifts: number) => string][] = [
  ['Gifts', (_, gifts) => String(gifts)],
  ['Paid in', c => exact(c.gross)],
  ['Bank fees', c => exact(c.fees)],
  ['Sent back to donors', c => exact(c.refunds)],
  ['Reminder and receipt emails', c => exact(c.email)],
  ['Hosting and ledger', c => exact(c.hosting)],
  ['Left for the shelter', c => exact(c.net)]
]
get('cost-rows').replaceChildren(...table.map(([name, value], index) => {
  const row = make('tr', index === table.length - 1 ? 'font-bold' : '')
  row.append(make('th', 'text-left py-1.5 font-normal', name), ...cases.map(c => make('td', '', value(cost(c), c.gifts))))
  return row
}))

select('test').onchange = resetYears
select('budget').onchange = render
select('year').onchange = render
resetYears()
