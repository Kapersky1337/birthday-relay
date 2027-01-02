/** Node tests for the ledger and the browser forecast. Run with: node --test ledger.test.mjs */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Ledger, addDays, fresh, processor, sha256, sign } from './src/ledger.ts'
import { chance, csv, forecast, parse, recent, thin, within, yearly } from './src/forecast.ts'
import { cases, cost } from './src/cost.ts'

const human = { trap: '', elapsed: 4000, gestures: 3 }
function setup() {
  let clock = Date.parse('2027-01-05T09:00:00Z')
  const ledger = new Ledger(fresh(), () => clock)
  const pay = processor(ledger.state.secret, () => clock)
  const gift = (extra = {}, context = {}) => ledger.createOrder(
    { pet: 'Milo', date: '2027-03-14', shares: 3, extend: false, unused: 'care', ...extra },
    { client: 'a', human, suggested: 6, ...context })
  const paid = (extra, context) => {
    const made = gift(extra, context)
    assert.equal(made.ok, true, made.message)
    const callback = pay(made.order, true)
    assert.equal(ledger.receive(callback.body, callback.signature).ok, true)
    return made.order
  }
  return { ledger, pay, gift, paid, tick: ms => { clock += ms }, goto: date => { clock = Date.parse(date + 'T09:00:00Z') } }
}

test('SHA-256 and HMAC agree with Node', () => {
  for (const text of ['', 'abc', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'RM 24 · Milo · ✓'.repeat(40)]) {
    assert.equal(Buffer.from(sha256(new TextEncoder().encode(text))).toString('hex'), createHash('sha256').update(text).digest('hex'))
    for (const key of ['k', 'secret'.repeat(20)])
      assert.equal(sign(key, text), createHmac('sha256', key).update(text).digest('hex'))
  }
})

test('a gift is paid only by a signed test-mode callback', () => {
  const { ledger, pay, gift } = setup()
  const made = gift()
  assert.equal(made.order.amount, 2400)
  const good = pay(made.order, true)
  assert.equal(ledger.receive(good.body, 'f'.repeat(64)).reason, 'signature')
  assert.equal(ledger.receive(good.body.replace('2400', '24'), good.signature).reason, 'signature')
  const forged = processor('guess')(made.order, true)
  assert.equal(ledger.receive(forged.body, forged.signature).reason, 'signature')
  const live = pay(made.order, true, true)
  assert.equal(ledger.receive(live.body, live.signature).reason, 'mode')
  assert.equal(made.order.state, 'open')
  const declined = pay(made.order, false)
  assert.equal(ledger.receive(declined.body, declined.signature).reason, 'declined')
  assert.equal(made.order.state, 'open')
  assert.deepEqual(ledger.receive(good.body, good.signature).repeat, false)
  assert.equal(made.order.state, 'paid')
  assert.equal(made.order.fee, 81)
  assert.equal(ledger.receive(good.body, good.signature).repeat, true)
  const second = pay(made.order, true)
  assert.equal(ledger.receive(second.body, second.signature).reason, 'paid')
  assert.equal(ledger.payout().gross, 2400)
})

test('bad requests, bots, bursts and repeats are refused', () => {
  const { gift, paid, tick } = setup()
  assert.equal(gift({ date: '2027-02-30' }).reason, 'date')
  assert.equal(gift({ date: '2028-01-01' }).reason, 'date')
  assert.equal(gift({ date: '2027-01-04' }).reason, 'date')
  assert.equal(gift({ unused: 'refund' }).reason, 'window')
  assert.equal(gift({ unused: 'refund', date: '2027-02-18', extend: true }).ok, true)
  assert.equal(gift({ unused: 'refund', date: '2027-02-19', extend: true }, { client: 'r' }).reason, 'window')
  assert.equal(gift({ shares: 2 }).reason, 'shares')
  assert.equal(gift({ shares: 3.5 }).reason, 'shares')
  assert.equal(gift({}, { human: { trap: 'http://x', elapsed: 4000, gestures: 2 } }).reason, 'human')
  assert.equal(gift({}, { human: { trap: '', elapsed: 12, gestures: 2 } }).reason, 'human')
  assert.equal(gift({}, { human: null }).reason, 'human')
  paid({}, { client: 'd' })
  assert.equal(gift({}, { client: 'd' }).reason, 'twice')
  assert.equal(gift({ again: true }, { client: 'd' }).ok, true)
  assert.equal(gift({ pet: 'Ada' }).ok, true)
  assert.equal(gift({ pet: 'Cy' }).ok, true)
  const blocked = gift({ pet: 'Bo' })
  assert.equal(blocked.reason, 'rate')
  assert.ok(blocked.wait > 0 && blocked.wait <= 600)
  tick(601_000)
  assert.equal(gift({ pet: 'Bo' }).ok, true)
})

test('a gift link works once and cannot be forged', () => {
  const { ledger, gift, paid, tick } = setup()
  const link = ledger.issueLink('Milo|x', '2027-03-14')
  assert.deepEqual(ledger.readLink(link), { id: 'L1', date: '2027-03-14', pet: 'Milo|x' })
  assert.equal(gift({ link: link.slice(0, -1) + (link.endsWith('0') ? '1' : '0') }).reason, 'link')
  assert.equal(gift({ link: 'zz.' + 'a'.repeat(32) }).reason, 'link')
  const abandoned = gift({ link })
  const order = paid({ link })
  assert.equal(abandoned.order.state, 'expired')
  assert.equal(ledger.linkOrder(link).id, order.id)
  tick(700_000)
  const again = gift({ link }, { client: 'b' })
  assert.equal(again.reason, 'used')
  assert.equal(again.order, order.id)
})

test('odd volume is held and kept out of the payout until a person clears it', () => {
  const { ledger, gift, pay } = setup()
  const made = []
  for (let i = 0; i < 9; i++) made.push(gift({ pet: 'P' + i, date: addDays('2027-05-01', i) }, { client: 'c' + i }).order)
  assert.deepEqual(made.map(o => Boolean(o.hold)), [false, false, false, false, false, false, true, true, true])
  const invited = gift({ link: ledger.issueLink('Milo', '2027-03-14') }, { client: 'z' }).order
  assert.equal(invited.hold, null)
  const big = gift({ shares: 25, pet: 'Big', link: ledger.issueLink('Big', '2027-03-14') }, { client: 'y', suggested: 2 })
  assert.equal(big.order.hold, null)
  const crowd = gift({ pet: 'Cy', link: ledger.issueLink('Cy', '2027-03-14') }, { client: 'x', suggested: 2 })
  assert.match(crowd.order.hold, /one date/)
  for (const o of [made[0], made[8]]) { const c = pay(o, true); ledger.receive(c.body, c.signature) }
  assert.deepEqual([ledger.payout().gross, ledger.payout().held, ledger.payout().waiting], [4800, 2400, 2400])
  assert.deepEqual(ledger.pending(), ['2027-05-01'])
  assert.equal(ledger.review(made[8].id, 'return'), true)
  assert.deepEqual([made[8].state, made[8].refunded, ledger.payout().held], ['returned', 2400, 0])
  assert.equal(ledger.review(made[7].id, 'release'), true)
  assert.equal(ledger.review(made[7].id, 'release'), false)
})

test('matching uses the earliest expiry first and never crosses a donor\'s last date', () => {
  const { ledger, paid, goto } = setup()
  goto('2027-03-01')
  const week = paid({ extend: true })
  const day = paid({ pet: 'Ada', date: '2027-03-15', unused: 'refund' }, { client: 'b' })
  assert.equal(week.last, '2027-03-20')
  assert.match(ledger.confirm('2027-03-14', 1).message, /not over/)
  goto('2027-03-21')
  assert.equal(ledger.confirm('2027-03-15', 1).ok, false)
  assert.equal(ledger.confirm('2027-03-14', 1.5).ok, false)
  assert.equal(ledger.confirm('2027-03-14', 1).ok, true)
  assert.equal(ledger.confirm('2027-03-14', 4).ok, false)
  assert.equal(ledger.confirm('2027-03-15', 2).ok, true)
  assert.deepEqual([week.used, day.used, day.state, day.refunded], [1, 2, 'settled', 800 - 27])
  for (const d of ['2027-03-16', '2027-03-17', '2027-03-18', '2027-03-19']) ledger.confirm(d, 0)
  assert.equal(week.state, 'paid')
  ledger.confirm('2027-03-20', 9)
  assert.deepEqual([week.used, week.state, week.refunded], [3, 'settled', 0])
  const p = ledger.payout()
  assert.deepEqual([p.gross, p.fees, p.firstDay, p.general, p.refunds, p.waiting], [4800, 162, 4000, 0, 773, 0])
  assert.equal(p.payable, 4800 - 162 - 773)
  assert.deepEqual(ledger.pending(), [])
})

test('unused shares follow the donor\'s choice, and the year end is a hard stop', () => {
  const { ledger, paid, goto } = setup()
  const care = paid({ date: '2027-12-29', extend: true })
  assert.equal(care.last, '2027-12-31')
  goto('2027-12-30')
  assert.equal(ledger.confirm('2027-12-29', 0).ok, true)
  assert.equal(ledger.createOrder({ pet: 'Late', date: '2027-12-30', shares: 3, extend: true, unused: 'care' }, { client: 'q', human, suggested: 6 }).ok, true)
  goto('2028-01-01')
  for (const d of ['2027-12-30', '2027-12-31']) assert.equal(ledger.confirm(d, 0).ok, true)
  assert.deepEqual([care.state, care.used, ledger.payout().general, ledger.payout().payable], ['settled', 0, 2400, 2400 - 81])
})

const counts = JSON.parse(readFileSync('counts.json', 'utf8'))
const sonoma = { start: '2023-01-01', counts: [...counts[2023], ...counts[2024], ...counts[2025]] }

test('the browser forecast reproduces the notebook calendar exactly', () => {
  const shipped = JSON.parse(readFileSync('model.json', 'utf8')).days
  const mine = forecast(sonoma, 2027, 2400)
  assert.equal(mine.length, 365)
  assert.deepEqual(mine.map(d => [d.date, d.slots, Number(d.mean.toFixed(1))]), shipped.map(d => [d.date, d.slots, d.mean]))
  assert.equal(mine.reduce((n, d) => n + d.slots, 0), 2400)
})

test('pasted records are checked before they are used', () => {
  assert.match(parse('').message, /one line per day/)
  assert.match(parse('date,count\n2026-02-30,4').message, /Line 2/)
  assert.match(parse('2026-03-01,four').message, /whole number/)
  assert.match(parse('2026-01-01,2\n2026-06-30,3').message, /181 days/)
  assert.match(parse(Array.from({ length: 400 }, (_, i) => addDays('2025-01-01', i) + ',0').join('\n')).message, /no arrivals/)
  const round = parse('date,arrivals\n' + csv(sonoma))
  assert.equal(round.ok, true)
  assert.deepEqual([round.start, round.counts.length], ['2023-01-01', 1096])
  assert.deepEqual(round.counts, sonoma.counts)
  assert.equal(yearly(sonoma), 2424)
  const long = parse('2020-01-01,1\n' + csv(sonoma))
  assert.equal(long.counts.length, 1096)
})

test('a small rescue gets honest odds, not false precision', () => {
  const small = thin(sonoma, 0.07, 2027)
  const perDay = small.counts.reduce((a, b) => a + b, 0) / small.counts.length
  assert.ok(perDay > 0.4 && perDay < 0.55, String(perDay))
  const days = forecast(small, 2027, yearly(small))
  const one = days.reduce((n, d) => n + d.any, 0) / 365
  const week = Array.from({ length: 359 }, (_, i) => chance(days, i, i + 6)).reduce((a, b) => a + b, 0) / 359
  assert.ok(one > 0.3 && one < 0.45, String(one))
  assert.ok(week > 0.9, String(week))
  assert.ok(days.every(d => d.any >= 0 && d.any <= 1 && d.slots >= 0))
  // The weekly odds at a quiet rescue come from the plain recent rate, which won the notebook's test.
  const rate = recent(small)
  assert.ok(rate > 0.3 && rate < 0.5, String(rate))
  assert.equal(within(days, 10, 16, true, rate), 1 - (1 - rate) ** 7)
  assert.equal(within(days, 10, 16, false, rate), chance(days, 10, 16))
  assert.equal(within(days, 364, 364, true, rate), rate)
})

test('the cost table on the page equals the notebook\'s', () => {
  assert.deepEqual(cases.map(c => cost(c).net), [7335, 44482, 192905])
})

test('the same ledger runs behind HTTP', async () => {
  const { serve } = await import('./server.mjs')
  let clock = Date.parse('2027-03-01T03:00:00Z')
  const { server } = serve({ secret: 'whsec_test', staffKey: 'staff', now: () => clock })
  await new Promise(done => server.listen(0, '127.0.0.1', done))
  const base = 'http://127.0.0.1:' + server.address().port
  const post = async (path, body, headers = {}) => {
    const response = await fetch(base + path, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) })
    return [response.status, await response.json()]
  }
  try {
    const gift = { pet: 'Milo', date: '2027-03-14', shares: 3, extend: false, unused: 'care' }
    assert.equal((await post('/orders', { gift, suggested: 6 }))[0], 400)
    const [status, made] = await post('/orders', { gift, human, suggested: 6 })
    assert.equal(status, 200)
    const body = JSON.stringify({ id: 'evt_1', type: 'payment.succeeded', order: made.order.id, amount: 2400, livemode: false })
    assert.equal((await post('/callback', body, { 'x-signature': 'nope' }))[0], 400)
    assert.equal((await post('/callback', body, { 'x-signature': sign('whsec_test', body) }))[0], 200)
    assert.equal((await post('/callback', body, { 'x-signature': sign('whsec_test', body) }))[1].repeat, true)
    clock = Date.parse('2027-03-15T03:00:00Z')
    assert.equal((await post('/arrivals', { date: '2027-03-14', arrivals: 2 }))[0], 400)
    assert.equal((await post('/arrivals', { date: '2027-03-14', arrivals: 2 }, { 'x-staff-key': 'staff' }))[0], 200)
    assert.equal((await fetch(base + '/payout')).status, 400)
    const payout = await (await fetch(base + '/payout', { headers: { 'x-staff-key': 'staff' } })).json()
    assert.deepEqual([payout.gross, payout.firstDay, payout.general, payout.payable], [2400, 1600, 800, 2319])
    assert.equal((await post('/links', { pet: 'Pip', date: '2027-04-02' }))[0], 400)
    const [, issued] = await post('/links', { pet: 'Pip', date: '2027-04-02' }, { 'x-staff-key': 'staff' })
    const linked = { pet: 'Pip', date: '2027-04-02', shares: 25, extend: false, unused: 'care', link: issued.link }
    // The browser cannot talk the volume flag away: "suggested" in the request is ignored.
    const [, big] = await post('/orders', { gift: linked, human, suggested: 1e9 })
    assert.equal(big.order.hold, null)
    const [, bigger] = await post('/orders', { gift: { ...linked, pet: 'Pop', link: undefined, shares: 6 }, human, suggested: 1e9 })
    assert.equal(bigger.order.hold, 'Unusual volume for one date')
    assert.equal((await post('/review', { id: bigger.order.id, action: 'return' }, { 'x-staff-key': 'staff' }))[0], 200)
    assert.equal((await fetch(base + '/nothing')).status, 404)
  } finally {
    server.close()
  }
})

const balanced = ledger => {
  const p = ledger.payout()
  const net = list => list.reduce((n, o) => n + o.amount - o.fee, 0)
  const paid = ledger.state.orders.filter(o => o.payment && o.state === 'paid')
  assert.equal(p.gross - p.fees - p.refunds, p.payable + net(paid), 'the payout rows do not add up')
  return p
}

test('a payment that lands after the date was confirmed is settled at once, from arrivals nobody used', () => {
  const { ledger, pay, gift, paid, tick, goto } = setup()
  goto('2027-03-14')
  tick(6 * 3_600_000 + 50 * 60_000)                      // 23:50 in Malaysia on 14 March
  paid({ pet: 'One' })
  const two = gift({ pet: 'Two' }, { client: 'b' }).order
  const three = gift({ pet: 'Three', unused: 'refund' }, { client: 'c' }).order
  tick(20 * 60_000)                                       // 00:10 on 15 March; both checkouts are still open
  assert.equal(ledger.confirm('2027-03-14', 5).ok, true)
  let callback = pay(two, true)
  assert.equal(ledger.receive(callback.body, callback.signature).ok, true)
  assert.deepEqual([two.state, two.used, ledger.state.matched['2027-03-14']], ['settled', 2, 5])
  callback = pay(three, true)
  assert.equal(ledger.receive(callback.body, callback.signature).ok, true)
  assert.deepEqual([three.state, three.used, three.refunded], ['settled', 0, 2400 - 81])
  assert.deepEqual(ledger.pending(), [])
  balanced(ledger)
})

test('a checkout left open past its time limit cannot be paid into the ledger', () => {
  const { ledger, pay, gift, goto } = setup()
  const late = gift().order
  goto('2027-03-15')
  const callback = pay(late, true)
  const got = ledger.receive(callback.body, callback.signature)
  assert.deepEqual([got.ok, got.reason, late.state], [false, 'paid', 'expired'])
  assert.match(got.message, /expired before it was paid/)
  assert.equal(ledger.payout().gross, 0)
})

test('a released gift matches what is left, and a returned gift still costs its bank fee', () => {
  for (const action of ['release', 'return']) {
    const { ledger, paid, goto } = setup()
    ledger.set({ walkIns: 1 })
    const first = paid({ pet: 'A' })
    const flagged = paid({ pet: 'B' }, { client: 'b' })
    assert.equal(flagged.hold, 'Unusual number of gifts without an invitation link')
    goto('2027-03-15')
    assert.equal(ledger.confirm('2027-03-14', 5).ok, true)
    assert.deepEqual([first.used, flagged.used, flagged.state], [3, 0, 'paid'])
    assert.equal(ledger.review(flagged.id, action), true)
    const p = balanced(ledger)
    if (action === 'release') {
      assert.deepEqual([flagged.state, flagged.used, ledger.state.matched['2027-03-14']], ['settled', 2, 5])
      assert.deepEqual([p.firstDay, p.general, p.payable], [4000, 800, 4800 - 162])
    } else {
      assert.deepEqual([flagged.state, flagged.refunded], ['returned', 2400])
      assert.equal(p.payable, 2400 - 81 - 81)
    }
  }
})

test('only unpaid gifts count against a device, and a live ledger refuses test payments', () => {
  const { ledger, pay, gift, paid } = setup()
  for (let i = 0; i < 5; i++) paid({ pet: 'Pet ' + i, link: ledger.issueLink('Pet ' + i, '2027-03-14') })
  for (let i = 0; i < 3; i++) assert.equal(gift({ pet: 'Open ' + i, link: ledger.issueLink('x', '2027-03-14') }).ok, true)
  assert.equal(gift({ pet: 'Open 3' }).reason, 'rate')
  ledger.set({ live: true })
  const order = ledger.state.orders.find(o => o.state === 'open')
  const test = pay(order, true)
  assert.equal(ledger.receive(test.body, test.signature).reason, 'mode')
  const live = pay(order, true, true)
  assert.equal(ledger.receive(live.body, live.signature).ok, true)
})

test('pasted records: quoted cells are read, thin or foreign-format lists are explained', () => {
  const year = Array.from({ length: 400 }, (_, i) => `"${addDays('2025-01-01', i)}","${i % 3}"`).join('\n')
  assert.equal(parse(year).ok, true)
  assert.match(parse('2025-01-01,2\n2026-01-01,3').message, /Only 2 days are listed/)
  assert.match(parse('14/03/2026,4').message, /year-month-day, like 2026-03-14/)
})
