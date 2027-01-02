/**
 * Reference sketch: the same ledger module behind HTTP. It is not deployed and it is not ready to take real money.
 * Run it locally with `node server.mjs`; ledger.test.mjs exercises every route.
 *
 * Before a shelter could go live, at least this is still to do:
 *   - Keep the state in a database. It lives in memory here, so a restart loses orders and invalidates links already sent.
 *   - Set LEDGER_SECRET to the processor's webhook signing secret and LEDGER_LIVE=1, and map the processor's own
 *     event format to the one receive() reads.
 *   - Replace human() with a server-side check of a challenge token (Cloudflare Turnstile, for example).
 *   - Give suggest() the shelter's calendar, so the unusual-volume flag has a real baseline.
 *   - Take the visitor's address from the header the host sets. Behind a proxy the socket address is shared.
 *   - Put staff routes behind real sign-in, not one shared key.
 */
import { createServer } from 'node:http'
import { Ledger, fresh } from './src/ledger.ts'

export function serve({
  secret = process.env.LEDGER_SECRET, staffKey = process.env.STAFF_KEY, live = process.env.LEDGER_LIVE === '1',
  suggest = () => 0, now = Date.now
} = {}) {
  const state = fresh()
  if (secret) state.secret = secret
  state.settings.live = live
  const ledger = new Ledger(state, now)
  const human = signals => signals && typeof signals === 'object' ? signals : null
  const staff = route => (body, request, raw) => staffKey && request.headers['x-staff-key'] === staffKey
    ? route(body, request, raw) : { ok: false, message: 'Staff only.' }
  const routes = {
    // The volume baseline comes from the server's own calendar, never from the browser.
    'POST /orders': (body, request) => ledger.createOrder(body.gift ?? {}, {
      client: request.socket.remoteAddress ?? 'unknown', human: human(body.human), suggested: suggest(String(body.gift?.date))
    }),
    'POST /callback': (_, request, raw) => ledger.receive(raw, String(request.headers['x-signature'] ?? '')),
    'POST /links': staff(body => ({ ok: true, link: ledger.issueLink(String(body.pet ?? ''), String(body.date)) })),
    'POST /arrivals': staff(body => ledger.confirm(String(body.date), body.arrivals)),
    'POST /review': staff(body => ({ ok: ledger.review(String(body.id), body.action === 'release' ? 'release' : 'return') })),
    'GET /payout': staff(() => ({ ok: true, ...ledger.payout() }))
  }
  const server = createServer(async (request, response) => {
    const route = routes[`${request.method} ${request.url}`]
    let raw = ''
    for await (const chunk of request) {
      raw += chunk
      if (raw.length > 10_000) break
    }
    let result = { ok: false, message: 'Not found.' }
    try {
      if (route) result = route(request.method === 'POST' && request.url !== '/callback' ? JSON.parse(raw || '{}') : {}, request, raw)
    } catch {
      result = { ok: false, message: 'Bad request.' }
    }
    response.writeHead(!route ? 404 : result.ok ? 200 : 400, { 'content-type': 'application/json' })
    response.end(JSON.stringify(result))
  })
  return { server, ledger }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT) || 8787
  serve().server.listen(port, '127.0.0.1', () => console.log(`Birthday Relay test ledger on http://127.0.0.1:${port}`))
}
