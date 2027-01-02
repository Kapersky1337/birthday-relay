import { addDays, processor, ringgit, type Created, type Order } from './ledger.ts'
import { within } from './forecast.ts'
import {
  actions, atCheckout, button, calendar, download, exact, get, input, inYear, ledger, make, now, onChange, percent, put,
  refresh, remember, saved, short, start, unit
} from './app.ts'
import './desk.ts'
import './study.ts'

const pay = processor(saved.state.secret, now)
let shares = 3
let current: Order | null = null
let link: string | null = null
let again = false
let shownAt = performance.now()
let gestures = 0
for (const type of ['pointerdown', 'keydown'] as const)
  addEventListener(type, event => { if (event.isTrusted) gestures++ }, true)

const ix = () => calendar.days.findIndex(d => d.date === input('date').value)
const pet = () => input('pet').value.trim() || 'a dear friend'
const quiet = () => calendar.perDay < 1
const range = (o: Order) => o.last === o.date ? short(o.date, false, true) : `${short(o.date)} to ${short(o.last, false, true)}`

function show(panel: 'pledge' | 'checkout' | 'ticket') {
  for (const id of ['pledge', 'checkout', 'ticket']) get(id).hidden = id !== panel
  if (panel === 'pledge') shownAt = performance.now()
  const heading = panel === 'checkout' ? get('checkout-title') : panel === 'ticket' ? get('receipt') : null
  heading?.focus({ preventScroll: true })
  if (window.innerWidth < 1024 || get('panel').getBoundingClientRect().top < 0) get('panel').scrollIntoView({ block: 'start' })
}
function refuse(message: string, order?: string, twice = false) {
  put('refusal-text', message)
  get('refusal').hidden = false
  button('again').hidden = !twice
  button('view').hidden = !order || twice
  button('view').onclick = () => { if (order) openReceipt(order) }
}

function update() {
  const { days } = calendar
  const s = ledger.state.settings
  const date = input('date').value
  const i = ix()
  const past = i >= 0 && date < ledger.today()
  shares = Math.min(s.maxShares, Math.max(s.minShares, shares))
  button('submit').disabled = i < 0 || past
  put('dedication', pet())
  get('week').replaceChildren()
  get('warning').hidden = true
  get('invited').hidden = !link
  put('invited', link ? 'Opened from a signed gift link. It pays for one gift.' : '')
  put('units', `${shares} ${unit(shares)} · ${ringgit(shares * s.price)}`)
  put('rate', `${ringgit(s.price)} a share, a sample price the shelter sets · minimum ${s.minShares}`)
  put('amount', String(shares))
  if (i < 0 || past) {
    put('forecast', past ? 'That date has passed. Choose a later one.' : 'Choose a date from 1 January to 31 December 2027.')
    put('source', '')
    put('stamp', '2027')
    put('window', 'Allow up to six more days')
    put('permission', 'Select a valid date to see the exact limit.')
    put('refund-note', '')
    for (const id of ['extend', 'minus', 'plus']) get<HTMLInputElement>(id).disabled = true
    put('submit', 'Choose a valid date')
    return
  }
  const { slots, mean, any } = days[i]
  const end = Math.min(i + 6, days.length - 1)
  const week = days.slice(i, end + 1).reduce((n, d) => n + d.mean, 0)
  if (end === i) input('extend').checked = false
  input('extend').disabled = end === i
  const extended = input('extend').checked
  put('stamp', short(date))
  put('forecast', quiet()
    ? `${short(date, true)} · ${mean.toFixed(1)} arrivals expected that day, ${week.toFixed(1)} in the seven days from it`
    : `${short(date, true)} · ${mean.toFixed(1)} arrivals expected · ${slots} ${unit(slots)} suggested`)
  put('source', `Forecast from ${calendar.source}. Chance that at least one animal arrives: ${percent(any)} on the day, ${percent(within(days, i, end, quiet(), calendar.recent))} within the week.`)
  const first = Math.max(0, Math.min(days.length - 7, i - 3))
  for (let j = first; j < first + 7; j++) {
    const b = make('button', 'text-center rounded-lg p-1 min-h-14 text-xs ' +
      (j === i ? 'bg-[#f7d373] text-[#2b2d20]' : 'bg-[#f6f5ef] hover:bg-[#f4ead4] text-[#475045]'))
    b.type = 'button'
    b.setAttribute('aria-pressed', String(j === i))
    b.setAttribute('aria-description', (quiet() ? 'Expected arrivals on ' : 'Suggested shares for ') + short(days[j].date, true))
    b.append(make('span', 'block text-[10px] whitespace-nowrap', short(days[j].date)),
      make('strong', 'block mt-1 text-base', quiet() ? days[j].mean.toFixed(1) : String(days[j].slots)))
    b.onclick = () => {
      if (i !== j) input('extend').checked = quiet()
      input('date').value = days[j].date
      update()
      get('week').querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
    }
    get('week').append(b)
  }
  button('minus').disabled = shares <= s.minShares
  button('plus').disabled = shares >= s.maxShares
  if (extended ? shares > Math.round(week) : shares > slots) {
    put('warning', (extended ? 'More than this shelter usually sees in those seven days.'
      : end > i && quiet() ? 'More than this shelter usually sees on one date. Six more days would help.'
      : 'More than the calendar expects to match on this date.') + ' Extra shares follow your choice below.')
    get('warning').hidden = false
  }
  put('window', end === i ? 'This campaign ends on 31 Dec' : `Allow matches through ${short(days[end].date)}`)
  put('permission', extended
    ? `Any arrival from ${short(date)} through ${short(days[end].date)} may use my shares. Earlier expiries go first, so my shares can match later even if an animal arrives on my date.`
    : `Only arrivals on ${short(date)} can use my shares.`)
  const can = ledger.refundable(days[extended ? end : i].date)
  input('refund').disabled = !can
  if (!can && input('refund').checked) input('care').checked = true
  put('refund-note', can ? '' : `Offered when your last date is within ${s.refundDays} days, the bank’s limit for sending money back.`)
  put('submit', `Continue to payment · ${ringgit(shares * s.price)} →`)
}

function openCheckout(order: Order) {
  current = order
  put('pay-to', ledger.state.settings.payee + ' · verified payee')
  put('pay-for', `${order.pet || 'a dear friend'} · ${range(order)}`)
  put('pay-order', order.id)
  put('pay-amount', exact(order.amount))
  get('pay-note').hidden = true
  atCheckout(order.id)
  show('checkout')
}
function renderReceipt() {
  const o = current
  if (!o || !o.payment) return
  const spare = o.shares - o.used
  put('receipt-kind', `${o.state === 'returned' ? 'Returned' : 'Paid'} · test mode · receipt ${o.id}`)
  put('receipt', `For ${o.pet || 'a dear friend'}`)
  put('limit', `${ringgit(o.amount)} · ${o.shares} ${unit(o.shares)}`)
  put('terms', o.last === o.date ? `For arrivals on ${range(o)} only.` : `For arrivals from ${range(o)}, inclusive. Earliest expiry first.`)
  put('status', o.state === 'returned' ? 'The shelter checked this gift and returned it in full.'
    : o.hold ? 'Paid. The shelter will check this gift before it counts.'
    : o.state === 'settled' ? `${o.used} of ${o.shares} shares matched arrivals.` +
      (!spare ? '' : o.unused === 'care' ? ` ${ringgit(spare * o.price)} went to general care.` : ` ${exact(o.refunded)} is on its way back to you.`)
    : o.used ? `${o.used} of ${o.shares} shares matched so far. Waiting for the rest of your dates.`
    : 'Paid. The shelter confirms arrivals once your date has passed.')
  put('money', o.state === 'returned' ? `${exact(o.refunded)} went back to you.`
    : `The shelter receives ${exact(o.amount - o.fee - o.refunded)}: your ${exact(o.amount)} less the ${exact(o.fee)} bank fee` +
      (o.refunded ? ` and the ${exact(o.refunded)} returned to you.` : '.'))
  put('promise', o.unused === 'refund' ? 'You asked for unused shares to come back to you, less their part of the bank fee.'
    : 'You asked for unused shares to go to the shelter’s general care.')
}
function openReceipt(id: string) {
  const order = ledger.state.orders.find(o => o.id === id)
  if (!order || !order.payment) return
  current = order
  renderReceipt()
  show('ticket')
}
actions.receipt = id => { openReceipt(id); get('panel').scrollIntoView({ block: 'center' }) }
actions.calendar = () => { input('extend').checked = quiet(); update() }

get<HTMLFormElement>('pledge').onsubmit = event => {
  event.preventDefault()
  get('refusal').hidden = true
  update()
  const i = ix()
  if (i < 0) return
  const made: Created = ledger.createOrder({
    pet: input('pet').value, date: input('date').value, shares, extend: input('extend').checked,
    unused: input('refund').checked ? 'refund' : 'care', link, again
  }, {
    client: saved.client, suggested: calendar.days[i].slots,
    human: { trap: input('website').value, elapsed: performance.now() - shownAt, gestures }
  })
  again = false
  if (made.ok) openCheckout(made.order)
  else refuse(made.message, made.order, made.reason === 'twice')
  refresh()
}
button('again').onclick = () => { again = true; get<HTMLFormElement>('pledge').requestSubmit() }
button('approve').onclick = () => {
  if (!current) return
  const callback = pay(current, true)
  const first = ledger.receive(callback.body, callback.signature)
  // Banks retry callbacks. Delivering it twice shows that the ledger counts the payment once.
  ledger.receive(callback.body, callback.signature)
  if (first.ok) {
    link = null
    atCheckout('')
    openReceipt(current.id)
  } else {
    put('pay-note', first.message)
    get('pay-note').hidden = false
  }
  refresh()
}
button('decline').onclick = () => {
  if (!current) return
  const callback = pay(current, false)
  ledger.receive(callback.body, callback.signature)
  put('pay-note', 'The test bank declined. Nothing was charged and the order is still open.')
  get('pay-note').hidden = false
  refresh()
}
button('cancel').onclick = () => { atCheckout(''); show('pledge') }
button('back').onclick = () => {
  current = null
  get('refusal').hidden = true
  input('care').checked = true
  input('extend').checked = quiet()
  if (input('date').value < ledger.today()) input('date').value = inYear(addDays(ledger.today(), 14))
  update()
  show('pledge')
  input('pet').focus()
}
button('plus').onclick = () => { shares++; update() }
button('minus').onclick = () => { shares--; update() }
input('pet').oninput = () => put('dedication', pet())
input('date').oninput = () => { input('extend').checked = quiet(); update() }
input('extend').onchange = update

button('save').onclick = () => {
  const order = current
  const art = document.querySelector('main svg')
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 730
  const ctx = canvas.getContext('2d')
  if (!ctx || !art || !order) return
  const image = new Image()
  image.onload = () => {
    ctx.fillStyle = '#f6ce61'
    ctx.fillRect(0, 0, 1200, 620)
    ctx.drawImage(image, 0, 0, 1200, 624)
    ctx.fillStyle = '#202822'
    ctx.font = 'bold 28px sans-serif'
    ctx.fillText('BIRTHDAY RELAY', 62, 96)
    ctx.font = 'italic 86px Georgia, serif'
    ctx.fillText('For ' + (order.pet || 'a dear friend'), 60, 236, 390)
    ctx.font = 'bold 44px sans-serif'
    ctx.fillText(short(order.date, false, true), 64, 320)
    ctx.fillStyle = '#193f33'
    ctx.fillRect(0, 620, 1200, 110)
    ctx.fillStyle = '#fffbf3'
    ctx.font = '30px sans-serif'
    ctx.fillText(`A first-day care gift · Test-mode receipt ${order.id}`, 62, 688)
    canvas.toBlob(blob => { if (blob) download('birthday-relay.png', blob) })
  }
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    new XMLSerializer().serializeToString(art).replace('<svg ', '<svg width="1200" height="624" '))
}

function useLink(value: string) {
  const read = ledger.readLink(value)
  get('refusal').hidden = true
  show('pledge')
  const used = ledger.linkOrder(value)
  if (!read) refuse('This gift link is not valid.')
  else if (used) refuse(`This gift link has already been used (receipt ${used.id}).`, used.id)
  else {
    link = value
    input('pet').value = read.pet
    input('date').value = read.date
    input('extend').checked = quiet()
    input('care').checked = true
  }
  update()
  get('panel').scrollIntoView({ block: 'center' })
}
function route() {
  const match = /^#gift=([0-9a-f.]+)$/.exec(location.hash)
  if (match) useLink(match[1])
}
if (!saved.reminder || !ledger.readLink(saved.reminder))
  remember(ledger.issueLink('Milo', inYear(addDays(ledger.today(), 14))))
const invitation = ledger.readLink(saved.reminder)
if (invitation) put('reminder-text', `Milo came home on ${short(invitation.date)}. This year, mark the day with a gift for the cats and dogs who arrive at the shelter on it.`)
get<HTMLAnchorElement>('reminder-link').onclick = event => { event.preventDefault(); useLink(saved.reminder) }
addEventListener('hashchange', route)

input('date').min = inYear(ledger.today())
input('date').value = inYear(addDays(ledger.today(), 14))
onChange(update)
onChange(renderReceipt)
start(() => {
  refresh()
  route()
  const waiting = ledger.state.orders.find(o => o.id === saved.checkout && o.state === 'open')
  if (waiting && !location.hash) openCheckout(waiting)
})
