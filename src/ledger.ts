/**
 * Birthday Relay ledger. Orders, signed payment callbacks, safeguards, matching and payout.
 * No DOM and no network: the demo runs it in the tab, server.mjs runs the same module behind HTTP.
 * Money is whole sen (RM 1 = 100 sen).
 */

const primes: number[] = []
for (let n = 2; primes.length < 64; n++) if (primes.every(p => n % p)) primes.push(n)
const fraction = (x: number) => Math.floor((x - Math.floor(x)) * 4294967296)
const ROUND = primes.map(p => fraction(Math.cbrt(p)))
const START = primes.slice(0, 8).map(p => fraction(Math.sqrt(p)))
const rotate = (x: number, n: number) => (x >>> n) | (x << (32 - n))

export function sha256(data: Uint8Array): Uint8Array {
  const h = new Uint32Array(START)
  const padded = new Uint8Array(((data.length + 72) >> 6) << 6)
  padded.set(data)
  padded[data.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(padded.length - 8, Math.floor(data.length / 0x20000000))
  view.setUint32(padded.length - 4, (data.length << 3) >>> 0)
  const w = new Uint32Array(64)
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + 4 * i)
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], b = w[i - 2]
      w[i] = w[i - 16] + (rotate(a, 7) ^ rotate(a, 18) ^ (a >>> 3)) + w[i - 7] + (rotate(b, 17) ^ rotate(b, 19) ^ (b >>> 10))
    }
    let [a, b, c, d, e, f, g, k] = h
    for (let i = 0; i < 64; i++) {
      const one = (k + (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) + ((e & f) ^ (~e & g)) + ROUND[i] + w[i]) >>> 0
      const two = ((rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0
      k = g; g = f; f = e; e = (d + one) >>> 0
      d = c; c = b; b = a; a = (one + two) >>> 0
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k
  }
  const out = new Uint8Array(32)
  h.forEach((word, i) => new DataView(out.buffer).setUint32(4 * i, word))
  return out
}

const bytes = (text: string) => new TextEncoder().encode(text)
const hex = (data: Uint8Array) => Array.from(data, b => b.toString(16).padStart(2, '0')).join('')

/** HMAC-SHA256 as lowercase hex. The same construction payment processors use to sign callbacks. */
export function sign(secret: string, message: string): string {
  let key: Uint8Array = bytes(secret)
  if (key.length > 64) key = sha256(key)
  const inner = new Uint8Array(64).fill(0x36), outer = new Uint8Array(64).fill(0x5c)
  key.forEach((b, i) => { inner[i] ^= b; outer[i] ^= b })
  const body = bytes(message)
  const first = new Uint8Array(64 + body.length)
  first.set(inner)
  first.set(body, 64)
  const second = new Uint8Array(96)
  second.set(outer)
  second.set(sha256(first), 64)
  return hex(sha256(second))
}

/** Compare without stopping at the first different character. */
export function same(a: string, b: string): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1))
  return diff === 0
}

export function token(length = 16): string {
  return hex(crypto.getRandomValues(new Uint8Array(length)))
}

export type Unused = 'care' | 'refund'
export type OrderState = 'open' | 'paid' | 'settled' | 'expired' | 'returned'

export interface Order {
  id: string; created: number; client: string; link: string | null
  pet: string; date: string; last: string
  shares: number; price: number; amount: number
  unused: Unused; state: OrderState; hold: string | null
  payment: string | null; fee: number; paidAt: number | null
  used: number; refunded: number
}

export interface Settings {
  payee: string; payeeVerified: boolean; live: boolean
  price: number; minShares: number; maxShares: number
  feeBp: number; feeFixed: number
  perClient: number; clientWindow: number
  walkIns: number; walkInWindow: number
  dateFactor: number; dateFloor: number
  openFor: number; refundDays: number
}

export interface Line { at: number; ok: boolean; what: string; detail: string }

export interface State {
  count: number; secret: string; linkSecret: string; settings: Settings
  orders: Order[]; seen: string[]; usedLinks: Record<string, string>
  arrivals: Record<string, number>; matched: Record<string, number>; log: Line[]
}

export interface Human { trap: string; elapsed: number; gestures: number }
export interface Request {
  pet: string; date: string; shares: number; extend: boolean; unused: Unused
  link?: string | null; again?: boolean
}
export interface Context { client: string; human: Human | null; suggested: number }
export type Refusal = 'payee' | 'date' | 'closed' | 'window' | 'shares' | 'human' | 'rate' | 'link' | 'used' | 'twice'
export type Created =
  | { ok: true; order: Order }
  | { ok: false; reason: Refusal; message: string; order?: string; wait?: number }
export type Received =
  | { ok: true; order: Order; repeat: boolean }
  | { ok: false; reason: 'signature' | 'mode' | 'order' | 'amount' | 'paid' | 'declined'; message: string }

export const defaults = (): Settings => ({
  payee: 'Sample Shelter', payeeVerified: true, live: false,
  price: 800, minShares: 3, maxShares: 25,
  feeBp: 130, feeFixed: 50,
  perClient: 3, clientWindow: 600_000,
  walkIns: 6, walkInWindow: 600_000,
  dateFactor: 3, dateFloor: 30,
  openFor: 1_800_000, refundDays: 50
})

export const fresh = (): State => ({
  count: 0, secret: token(), linkSecret: token(), settings: defaults(),
  orders: [], seen: [], usedLinks: {}, arrivals: {}, matched: {}, log: []
})

const DAY = 86_400_000
const stamp = (date: string) => Date.parse(date + 'T00:00:00Z')
export const addDays = (date: string, days: number) => new Date(stamp(date) + days * DAY).toISOString().slice(0, 10)
const validDate = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(stamp(date)) &&
  new Date(stamp(date)).toISOString().slice(0, 10) === date
const day = (date: string) => new Date(stamp(date)).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' })
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
export const ringgit = (sen: number) => 'RM ' + (sen % 100 ? (sen / 100).toFixed(2) : String(sen / 100))

export class Ledger {
  readonly state: State
  private readonly now: () => number
  private readonly save: (state: State) => void
  constructor(state: State, now: () => number = Date.now, save: (state: State) => void = () => {}) {
    this.state = state
    this.now = now
    this.save = save
  }

  private note(ok: boolean, what: string, detail: string) {
    this.state.log.unshift({ at: this.now(), ok, what, detail })
    this.state.log.length = Math.min(this.state.log.length, 120)
    this.save(this.state)
  }
  private refuse(reason: Refusal, message: string, extra: { order?: string; wait?: number } = {}): Created {
    this.note(false, 'Order refused', message)
    return { ok: false, reason, message, ...extra }
  }
  private sweep() {
    const cutoff = this.now() - this.state.settings.openFor
    for (const o of this.state.orders) if (o.state === 'open' && o.created < cutoff) o.state = 'expired'
  }
  /** The date in Malaysia (UTC+8). */
  today() {
    return new Date(this.now() + 8 * 3_600_000).toISOString().slice(0, 10)
  }
  /** The bank can return money for about 60 days, so a refund is promised only for dates inside that. */
  refundable(last: string) {
    return last <= addDays(this.today(), this.state.settings.refundDays)
  }
  fee(amount: number) {
    return Math.round(amount * this.state.settings.feeBp / 10_000) + this.state.settings.feeFixed
  }

  /** A one-use gift link for an invited adopter. The signature stops anyone minting their own. */
  issueLink(pet: string, date: string): string {
    const payload = hex(bytes(['L' + (++this.state.count), date, pet].join('|')))
    this.save(this.state)
    return payload + '.' + sign(this.state.linkSecret, payload).slice(0, 32)
  }
  readLink(link: string): { id: string; date: string; pet: string } | null {
    const [payload, mac] = link.split('.')
    if (!payload || !mac || !/^([0-9a-f]{2})+$/.test(payload)) return null
    if (!same(sign(this.state.linkSecret, payload).slice(0, 32), mac)) return null
    const text = new TextDecoder().decode(Uint8Array.from(payload.match(/../g) ?? [], b => parseInt(b, 16)))
    const [id, date, ...pet] = text.split('|')
    return { id, date, pet: pet.join('|') }
  }
  linkOrder(link: string): Order | null {
    const read = this.readLink(link)
    const id = read && this.state.usedLinks[read.id]
    return id ? this.state.orders.find(o => o.id === id) ?? null : null
  }

  createOrder(request: Request, context: Context): Created {
    const s = this.state.settings
    this.sweep()
    if (!s.payeeVerified) return this.refuse('payee', 'Gifts are paused until this shelter is verified as the payee.')
    if (!validDate(request.date) || !request.date.startsWith('2027-'))
      return this.refuse('date', 'Choose a date from 1 January to 31 December 2027.')
    const last = request.extend ? [addDays(request.date, 6), '2027-12-31'].sort()[0] : request.date
    if (request.date < this.today()) return this.refuse('date', 'That date has passed.')
    if (request.date in this.state.arrivals) return this.refuse('closed', 'That date has already been settled.')
    if (request.unused === 'refund' && !this.refundable(last))
      return this.refuse('window', `Money can be sent back only for dates within ${s.refundDays} days. Choose general care, or give closer to the day.`)
    if (!Number.isInteger(request.shares) || request.shares < s.minShares || request.shares > s.maxShares)
      return this.refuse('shares', `Choose ${s.minShares} to ${s.maxShares} shares.`)
    const h = context.human
    if (!h || h.trap !== '' || h.elapsed < 700 || h.gestures < 1)
      return this.refuse('human', 'This did not look like a person filling in the form.')
    const since = this.now() - s.clientWindow
    const mine = this.state.orders.filter(o => o.client === context.client && o.created > since && !o.payment)
    if (mine.length >= s.perClient) {
      const wait = Math.ceil((mine[mine.length - s.perClient].created + s.clientWindow - this.now()) / 1000)
      return this.refuse('rate', `Too many unpaid gifts started from this device. Try again in ${Math.ceil(wait / 60)} min.`, { wait })
    }
    let linkId: string | null = null
    if (request.link) {
      const read = this.readLink(request.link)
      if (!read) return this.refuse('link', 'This gift link is not valid.')
      const used = this.state.usedLinks[read.id]
      if (used) return this.refuse('used', `This gift link has already been used (receipt ${used}).`, { order: used })
      const waiting = this.state.orders.find(o => o.link === read.id && o.state === 'open')
      if (waiting) waiting.state = 'expired'
      linkId = read.id
    }
    const pet = request.pet.trim().slice(0, 22)
    const twin = this.state.orders.find(o => o.client === context.client && o.date === request.date &&
      o.pet.toLowerCase() === pet.toLowerCase() && (o.state === 'paid' || o.state === 'settled'))
    if (twin && !request.again)
      return this.refuse('twice', `You already gave for ${pet || 'this date'} (receipt ${twin.id}).`, { order: twin.id })
    const live = this.state.orders.filter(o => o.state === 'open' || o.state === 'paid')
    const walkIns = this.state.orders.filter(o => !o.link && o.created > this.now() - s.walkInWindow).length
    const onDate = live.filter(o => o.date === request.date).reduce((n, o) => n + o.shares, 0) + request.shares
    const hold = !linkId && walkIns >= s.walkIns ? 'Unusual number of gifts without an invitation link'
      : onDate > Math.max(s.dateFloor, s.dateFactor * context.suggested) ? 'Unusual volume for one date'
      : null
    const order: Order = {
      id: 'BR-' + String(++this.state.count).padStart(4, '0'), created: this.now(), client: context.client, link: linkId,
      pet, date: request.date, last, shares: request.shares, price: s.price, amount: request.shares * s.price,
      unused: request.unused === 'refund' ? 'refund' : 'care', state: 'open', hold,
      payment: null, fee: 0, paidAt: null, used: 0, refunded: 0
    }
    this.state.orders.push(order)
    this.note(true, 'Order ' + order.id, `${count(order.shares, 'share')} · ${ringgit(order.amount)} · awaiting payment` +
      (hold ? ' · will be held for review' : ''))
    return { ok: true, order }
  }

  /** The processor posts this after a payment attempt. Nothing is marked paid without a valid signature. */
  receive(body: string, signature: string): Received {
    const reject = (reason: Exclude<Received, { ok: true }>['reason'], message: string): Received => {
      this.note(false, 'Callback rejected', message)
      return { ok: false, reason, message }
    }
    if (!same(sign(this.state.secret, body), signature)) return reject('signature', 'Signature does not match. Nothing was marked paid.')
    const event = JSON.parse(body) as { id: string; type: string; order: string; amount: number; livemode: boolean }
    if (event.livemode !== this.state.settings.live)
      return reject('mode', `This ledger accepts ${this.state.settings.live ? 'live' : 'test-mode'} payments only.`)
    const order = this.state.orders.find(o => o.id === event.order)
    if (!order) return reject('order', 'No such order.')
    this.sweep()
    if (this.state.seen.includes(event.id)) {
      this.note(true, 'Repeat callback ignored', `${event.id} for ${order.id} was already processed.`)
      return { ok: true, order, repeat: true }
    }
    this.state.seen.push(event.id)
    if (event.type !== 'payment.succeeded') return reject('declined', `Payment for ${order.id} was declined. The order stays open.`)
    if (order.state === 'expired') return reject('paid', `${order.id} expired before it was paid. This payment is refunded in full.`)
    if (order.state !== 'open') return reject('paid', `${order.id} is already ${order.state}. A second payment would be refunded.`)
    if (event.amount !== order.amount) return reject('amount', `Paid amount does not match ${order.id}.`)
    order.state = 'paid'
    order.payment = event.id
    order.fee = this.fee(order.amount)
    order.paidAt = this.now()
    if (order.link) this.state.usedLinks[order.link] = order.id
    this.catchUp(order)
    this.close()
    this.note(true, 'Payment verified', `${order.id} · ${ringgit(order.amount)} · signed callback ${event.id}` +
      (order.hold ? ' · held: ' + order.hold : ''))
    return { ok: true, order, repeat: false }
  }

  private matchable(o: Order, date: string) {
    return o.state === 'paid' && !o.hold && o.used < o.shares && o.date <= date && date <= o.last
  }
  /** A gift that clears after some of its dates were confirmed may use only arrivals nobody else used. */
  private catchUp(o: Order) {
    if (o.state !== 'paid' || o.hold) return
    for (let d = o.date; d <= o.last && o.used < o.shares; d = addDays(d, 1)) {
      if (!(d in this.state.arrivals)) continue
      const take = Math.min(this.state.arrivals[d] - (this.state.matched[d] ?? 0), o.shares - o.used)
      o.used += take
      this.state.matched[d] = (this.state.matched[d] ?? 0) + take
    }
  }
  /** Dates the shelter still has to confirm, earliest first. */
  pending(): string[] {
    const dates = new Set<string>()
    for (const o of this.state.orders) if (o.state === 'paid' && !o.hold)
      for (let d = o.date; d <= o.last; d = addDays(d, 1)) if (!(d in this.state.arrivals)) dates.add(d)
    return [...dates].sort()
  }
  /** Record verified arrivals for one date. The count cannot be changed afterwards. */
  confirm(date: string, arrivals: number): { ok: boolean; message: string } {
    const say = (ok: boolean, message: string) => { this.note(ok, ok ? 'Arrivals confirmed' : 'Arrivals refused', message); return { ok, message } }
    if (date in this.state.arrivals) return say(false, `${day(date)} is already confirmed and cannot be edited.`)
    if (date >= this.today()) return say(false, `${day(date)} is not over yet.`)
    if (!Number.isInteger(arrivals) || arrivals < 0 || arrivals > 9999) return say(false, 'Enter a whole number from 0 to 9,999.')
    const waiting = this.pending()
    if (waiting.length && waiting[0] < date) return say(false, `Confirm ${day(waiting[0])} first.`)
    this.state.arrivals[date] = arrivals
    const queue = this.state.orders.filter(o => this.matchable(o, date))
      .sort((a, b) => a.last < b.last ? -1 : a.last > b.last ? 1 : a.created - b.created)
    let left = arrivals
    for (const o of queue) {
      const take = Math.min(left, o.shares - o.used)
      o.used += take
      left -= take
    }
    this.state.matched[date] = arrivals - left
    this.close()
    return say(true, `${day(date)} · ${count(arrivals, 'arrival')} · ${count(arrivals - left, 'share')} matched`)
  }
  private close() {
    for (const o of this.state.orders) {
      if (o.state !== 'paid' || o.hold) continue
      let done = o.used === o.shares
      if (!done) {
        done = true
        for (let d = o.date; d <= o.last; d = addDays(d, 1)) if (!(d in this.state.arrivals)) { done = false; break }
      }
      if (!done) continue
      o.state = 'settled'
      const spare = o.shares - o.used
      if (o.unused === 'refund' && spare) o.refunded = spare * o.price - Math.round(o.fee * spare / o.shares)
    }
  }
  /** A person at the shelter clears a held gift, or sends it back in full. */
  review(id: string, action: 'release' | 'return'): boolean {
    const o = this.state.orders.find(x => x.id === id)
    if (!o || !o.hold) return false
    if (action === 'return') {
      if (o.state === 'paid') { o.state = 'returned'; o.refunded = o.amount }
      else o.state = 'expired'
    }
    o.hold = null
    this.catchUp(o)
    this.close()
    this.note(true, action === 'release' ? 'Hold released' : 'Gift returned', id)
    return true
  }
  set(change: Partial<Settings>) {
    Object.assign(this.state.settings, change)
    this.save(this.state)
  }

  payout() {
    const paid = this.state.orders.filter(o => o.payment)
    const sum = (list: Order[], value: (o: Order) => number) => list.reduce((n, o) => n + value(o), 0)
    const held = paid.filter(o => o.hold)
    const clear = paid.filter(o => !o.hold && o.state !== 'returned')
    const settled = clear.filter(o => o.state === 'settled')
    const spare = (o: Order) => (o.shares - o.used) * o.price
    return {
      gifts: paid.length,
      gross: sum(paid, o => o.amount),
      fees: sum(paid, o => o.fee),
      held: sum(held, o => o.amount),
      waiting: sum(clear.filter(o => o.state === 'paid'), o => o.amount),
      firstDay: sum(clear, o => o.used * o.price),
      general: sum(settled.filter(o => o.unused === 'care'), spare),
      refunds: sum(paid, o => o.refunded),
      // A gift returned in full still cost the shelter its bank fee, which the bank keeps.
      payable: sum(settled, o => o.amount - o.fee - o.refunded) - sum(paid.filter(o => o.state === 'returned'), o => o.fee)
    }
  }
}

/** Stands in for the payment processor in test mode. It only knows the signing secret. */
export function processor(secret: string, now: () => number = Date.now) {
  return (order: { id: string; amount: number }, approve: boolean, livemode = false) => {
    const body = JSON.stringify({
      id: 'evt_' + token(6), type: approve ? 'payment.succeeded' : 'payment.failed',
      order: order.id, amount: order.amount, currency: 'MYR', method: 'fpx_test', created: now(), livemode
    })
    return { body, signature: sign(secret, body) }
  }
}
