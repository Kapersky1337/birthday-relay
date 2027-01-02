import { Ledger, addDays, fresh, processor, ringgit, type Human, type Order } from './ledger.ts'
import { csv, forecast, parse, recent, thin, yearly, type Sample } from './forecast.ts'
import {
  actions, button, calendar, exact, fmt, get, input, inYear, ledger, make, now, onChange, put, refresh, reset,
  samples, select, short, skip
} from './app.ts'

const span = (o: Order) => o.last === o.date ? short(o.date) : `${short(o.date)} to ${short(o.last)}`

function words(o: Order): string {
  const spare = o.shares - o.used
  if (o.state === 'returned') return 'Returned in full'
  if (o.hold) return o.state === 'open' ? 'Unpaid · would be flagged' : 'Flagged for a check'
  if (o.state === 'open') return 'Awaiting payment'
  if (o.state === 'paid') return o.used ? `${o.used} of ${o.shares} matched so far` : 'Paid · waiting for the date'
  return `${o.used} of ${o.shares} matched` +
    (!spare ? '' : o.unused === 'care' ? ` · ${ringgit(spare * o.price)} to general care` : ` · ${exact(o.refunded)} sent back`)
}

function gifts() {
  const rows = ledger.state.orders.filter(o => o.state !== 'expired').slice(-12).reverse()
  get('no-gifts').hidden = rows.length > 0
  get('gift-table').hidden = rows.length === 0
  get('gifts').replaceChildren(...rows.map(o => {
    const row = make('tr', 'border-t border-[#ece7da] align-top')
    const id = make('td', 'py-2 pr-3 whitespace-nowrap tabular-nums')
    if (o.payment) {
      const open = make('button', 'underline font-semibold', o.id)
      open.type = 'button'
      open.setAttribute('aria-label', 'Open receipt ' + o.id)
      open.onclick = () => actions.receipt(o.id)
      id.append(open)
    } else id.textContent = o.id
    const status = make('td', 'py-2 min-w-36', words(o))
    if (o.hold) {
      status.append(make('span', 'block text-xs text-[#8e301b]', o.hold))
      const choices = make('span', 'flex gap-3 mt-1')
      for (const [action, label] of [['release', 'Release'], ['return', o.payment ? 'Return the money' : 'Cancel']] as const) {
        const b = make('button', 'underline font-semibold text-xs', label)
        b.type = 'button'
        b.setAttribute('aria-label', `${label}: ${o.id}`)
        b.onclick = () => { ledger.review(o.id, action); refresh() }
        choices.append(b)
      }
      status.append(choices)
    }
    row.append(id, make('td', 'py-2 pr-3 break-words', o.pet || 'a dear friend'), make('td', 'py-2 pr-3 whitespace-nowrap', span(o)),
      make('td', 'py-2 pr-3 text-right tabular-nums whitespace-nowrap', exact(o.amount)), status)
    return row
  }))
}

function arrivals() {
  const today = ledger.today()
  const pending = ledger.pending()
  const due = pending.filter(d => d < today)
  get('arrivals').replaceChildren(...due.slice(0, 10).map(date => {
    const label = make('label', 'flex justify-between items-center gap-3 text-sm py-1.5', short(date, true))
    const field = make('input', 'w-24 text-center border border-[#b4b6ac] rounded p-2 text-base')
    field.type = 'number'
    field.min = '0'
    field.max = '9999'
    field.step = '1'
    field.inputMode = 'numeric'
    field.dataset.date = date
    label.append(field)
    return label
  }))
  button('confirm').hidden = due.length === 0
  button('jump').hidden = due.length === pending.length
  if (pending.length) put('jump', `Move the demo clock past ${short(pending[pending.length - 1])}`)
  put('arrivals-note', !pending.length ? 'No dates are waiting. After a gift is paid, its dates appear here.'
    : due.length ? 'Enter how many cats and dogs arrived, from the shelter’s own intake log. A confirmed count cannot be edited.'
    : `${short(pending[0])} can be confirmed once that day is over.`)
}
button('confirm').onclick = () => {
  let message = ''
  for (const field of get('arrivals').querySelectorAll('input')) {
    if (field.value === '' || !field.dataset.date) break
    const result = ledger.confirm(field.dataset.date, field.valueAsNumber)
    message = result.message
    if (!result.ok) break
  }
  refresh()
  put('arrivals-result', message ? 'Last entry: ' + message : 'Enter a count for the first date.')
}
button('jump').onclick = () => {
  const pending = ledger.pending()
  if (pending.length) skip(Math.round((Date.parse(pending[pending.length - 1]) - Date.parse(ledger.today())) / 86_400_000) + 1)
}

function payout() {
  const p = ledger.payout()
  const rows: [string, number][] = [
    ['Paid in by donors', p.gross], ['Bank fees', p.fees], ['Flagged for a check', p.held], ['Waiting for arrivals', p.waiting],
    ['Matched to first-day care', p.firstDay], ['To general care, as donors allowed', p.general], ['Sent back to donors', p.refunds]
  ]
  get('payout').replaceChildren(...rows.flatMap(([name, sen]) =>
    [make('dt', 'text-[#5f6259]', name), make('dd', 'text-right tabular-nums font-medium', exact(sen))]))
  put('payable', exact(p.payable))
  put('payout-note', `${p.gifts} paid ${p.gifts === 1 ? 'gift' : 'gifts'}. A gift counts as ready once its dates are confirmed and no flag is open. A flagged gift is left out of this figure until staff release it or send it back. Live, the bank’s processor pays the shelter directly and this page never holds money, so a flag is a note for staff, not a lock on the bank.`)
}

function setup() {
  const s = ledger.state.settings
  input('verified').checked = s.payeeVerified
  if (document.activeElement !== input('price')) input('price').value = String(s.price / 100)
  select('fees').value = s.feeBp + ',' + s.feeFixed
  put('today', short(ledger.today(), true, true))
}
input('verified').onchange = () => { ledger.set({ payeeVerified: input('verified').checked }); refresh() }
input('price').onchange = () => {
  const field = input('price')
  if (field.value && field.validity.valid) ledger.set({ price: field.valueAsNumber * 100 })
  refresh()
}
select('fees').onchange = () => {
  const [feeBp, feeFixed] = select('fees').value.split(',').map(Number)
  ledger.set({ feeBp, feeFixed })
  refresh()
}
button('next-day').onclick = () => skip(1)
button('next-week').onclick = () => skip(7)
button('reset').onclick = reset

function log() {
  get('no-log').hidden = ledger.state.log.length > 0
  get('log').replaceChildren(...ledger.state.log.slice(0, 8).map(line => {
    const item = make('li', 'py-1.5 border-t border-[#ece7da] first:border-0 ' + (line.ok ? '' : 'text-[#8e301b]'))
    item.append(make('strong', 'font-semibold', line.what), ' · ' + line.detail)
    return item
  }))
}

const person: Human = { trap: '', elapsed: 5000, gestures: 4 }
/** A scratch ledger with the desk's settings, so abuse tests never touch the visitor's own gifts. */
function trial() {
  const at = now()
  const l = new Ledger({ ...fresh(), settings: { ...ledger.state.settings, payeeVerified: true } }, () => at)
  const date = inYear(addDays(l.today(), 14))
  const gift = (client: string, human: Human | null = person, link: string | null = null, pet = 'Test') => l.createOrder(
    { pet, date, shares: l.state.settings.minShares, extend: false, unused: 'care', link }, { client, human, suggested: 6 })
  return { l, date, gift, pay: processor(l.state.secret, () => at) }
}
const attacks: { name: string; run: () => { held: boolean; result: string } }[] = [
  { name: 'A script posts 40 orders', run() {
    const { gift } = trial()
    let refused = 0
    for (let i = 0; i < 40; i++) {
      const r = gift('script', { trap: 'http://spam.example', elapsed: 3, gestures: 0 })
      if (!r.ok && r.reason === 'human') refused++
    }
    return { held: refused === 40, result: `${refused} of 40 refused. The hidden field was filled and nobody touched the page.` }
  } },
  { name: 'The script learns to look like a person', run() {
    const { l, gift } = trial()
    let accepted = 0, limited = 0
    for (let i = 0; i < 40; i++) {
      const r = gift('script', person, null, 'Pet ' + i)
      if (r.ok) accepted++
      else if (r.reason === 'rate') limited++
    }
    const limit = l.state.settings.perClient
    return { held: accepted === limit && limited === 40 - limit, result: `${accepted} accepted and still unpaid, ${limited} refused. One browser may have ${limit} unpaid gifts in ten minutes. Live, the count is kept by the server.` }
  } },
  { name: 'Forty devices pay for one date', run() {
    const { l, gift, pay } = trial()
    for (let i = 0; i < 40; i++) {
      const r = gift('device ' + i, person, null, 'Pet ' + i)
      if (r.ok) { const c = pay(r.order, true); l.receive(c.body, c.signature) }
    }
    const held = l.state.orders.filter(o => o.hold).length
    return { held: held === 40 - l.state.settings.walkIns, result: `${40 - held} counted, ${held} flagged for a person to check. ${exact(l.payout().held)} is left out of the ready figure until then.` }
  } },
  { name: 'A used gift link is opened again', run() {
    const { l, date, gift, pay } = trial()
    const link = l.issueLink('Milo', date)
    const first = gift('adopter', person, link)
    if (first.ok) { const c = pay(first.order, true); l.receive(c.body, c.signature) }
    const second = gift('someone else', person, link)
    return { held: !second.ok && second.reason === 'used', result: second.ok ? 'Accepted twice.' : 'Refused. ' + second.message }
  } },
  { name: 'A forged “paid” message arrives', run() {
    const { l, gift } = trial()
    const made = gift('donor')
    if (!made.ok) return { held: false, result: made.message }
    const forged = processor('a guessed key')(made.order, true)
    const got = l.receive(forged.body, forged.signature)
    return { held: !got.ok && got.reason === 'signature' && made.order.state === 'open', result: 'Refused. The signature does not match, and the order is still unpaid.' }
  } },
  { name: 'The bank sends the same message twice', run() {
    const { l, gift, pay } = trial()
    const made = gift('donor')
    if (!made.ok) return { held: false, result: made.message }
    const c = pay(made.order, true)
    const first = l.receive(c.body, c.signature), second = l.receive(c.body, c.signature)
    return { held: first.ok && second.ok && second.repeat && l.payout().gross === made.order.amount, result: `Counted once. The repeat was ignored, so the ledger counts ${exact(l.payout().gross)}, not double.` }
  } }
]
button('attack').onclick = () => {
  get('attacks').replaceChildren(...attacks.map(attack => {
    const outcome = attack.run()
    const item = make('li', 'py-2 border-t border-[#ece7da]')
    item.append(make('strong', 'block font-semibold', attack.name),
      make('span', outcome.held ? 'text-[#184b33]' : 'text-[#8e301b]', (outcome.held ? '' : 'This check did not hold. ') + outcome.result))
    return item
  }))
}

const records = get<HTMLTextAreaElement>('records')
function build(label: string) {
  const parsed = parse(records.value)
  if (!parsed.ok) {
    put('records-result', parsed.message)
    return
  }
  use(parsed, label, yearly(parsed))
  put('records-result', `Calendar rebuilt from ${fmt(parsed.counts.length)} days of records: ${parsed.perDay.toFixed(1)} arrivals a day.` +
    (parsed.perDay < 1 ? ' With under one arrival a day, a single date often has none. The seven-day window is now ticked by default and the gift form shows the odds.' : ' The gift form above now uses it.'))
}
function use(sample: Sample, label: string, budget: number) {
  calendar.days = forecast(sample, 2027, budget)
  calendar.perDay = sample.counts.reduce((a, b) => a + b, 0) / sample.counts.length
  calendar.recent = recent(sample)
  calendar.source = label
  actions.calendar()
  refresh()
}
button('build-calendar').onclick = () => build('the records you pasted')
button('sample-city').onclick = () => {
  records.value = 'date,arrivals\n' + csv(samples.austin)
  build('Austin Animal Center records for 2022–24, a sample')
}
button('sample-small').onclick = () => {
  records.value = 'date,arrivals\n' + csv(thin(samples.sonoma, 0.07, 2027))
  build('a made-up small rescue: Sonoma’s records thinned to about one arrival every two days')
}
button('sample-sonoma').onclick = () => {
  records.value = ''
  use(samples.sonoma, 'Sonoma County shelter records, a sample', 2400)
  put('records-result', 'Back to the Sonoma sample.')
}

for (const view of [gifts, arrivals, payout, setup, log]) onChange(view)
