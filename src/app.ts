import { Ledger, fresh, token, type State } from './ledger.ts'
import { forecast, recent, type Day, type Sample } from './forecast.ts'

declare const SAMPLES: { sonoma: Sample; austin: Sample }
export const samples = SAMPLES

export const get = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const element = document.getElementById(id)
  if (!element) throw new Error('Missing ' + id)
  return element as T
}
export const input = (id: string) => get<HTMLInputElement>(id)
export const button = (id: string) => get<HTMLButtonElement>(id)
export const select = (id: string) => get<HTMLSelectElement>(id)
export const put = (id: string, value: string) => { get(id).textContent = value }
export const fmt = (n: number) => n.toLocaleString('en-US')
export const unit = (n: number) => n === 1 ? 'share' : 'shares'
export const percent = (p: number) => p > 0.995 ? 'over 99%' : Math.round(100 * p) + '%'
export const exact = (sen: number) => 'RM ' + (sen / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const inYear = (date: string) => date < '2027-01-01' ? '2027-01-01' : date > '2027-12-31' ? '2027-12-31' : date
/** Set by the gift form, used by the desk. */
export const actions = { receipt: (_id: string) => {}, calendar: () => {} }
export function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (text) element.textContent = text
  return element
}
/** "14 Mar" from "2027-03-14". */
export const short = (date: string, weekday = false, year = false) =>
  new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', {
    timeZone: 'UTC', weekday: weekday ? 'short' : undefined, day: 'numeric', month: 'short', year: year ? 'numeric' : undefined
  })

interface Saved { state: State; offset: number; client: string; reminder: string; checkout: string }
const KEY = 'birthday-relay-test-3'
const HOUR = 3_600_000

function load(): Saved {
  try {
    const stored = localStorage.getItem(KEY)
    const kept = stored ? JSON.parse(stored) as Partial<Saved> : null
    const s = kept?.state
    if (kept && s && typeof kept.offset === 'number' && typeof kept.client === 'string' && typeof s.secret === 'string' &&
      Array.isArray(s.orders) && Array.isArray(s.log) && s.settings && s.arrivals && s.matched && s.usedLinks)
      return { state: s, offset: kept.offset, client: kept.client, reminder: String(kept.reminder ?? ''), checkout: String(kept.checkout ?? '') }
  } catch { /* storage can be blocked; the demo then lasts for this visit only */ }
  const real = new Date(Date.now() + 8 * HOUR).toISOString().slice(0, 10)
  const offset = real < '2026-12-18' || real > '2027-12-01' ? Date.parse('2027-03-01T02:00:00Z') - Date.now() : 0
  return { state: fresh(), offset, client: token(8), reminder: '', checkout: '' }
}

export const saved = load()
export const now = () => Date.now() + saved.offset
const persist = () => {
  try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch { /* see load() */ }
}
export const ledger = new Ledger(saved.state, now, persist)

export const calendar: { days: Day[]; source: string; perDay: number; recent: number; own: boolean } = {
  days: forecast(samples.sonoma, 2027, 2400),
  source: 'Sonoma County shelter records, a sample',
  perDay: samples.sonoma.counts.reduce((a, b) => a + b, 0) / samples.sonoma.counts.length,
  recent: recent(samples.sonoma),
  own: false
}

const views: (() => void)[] = []
export const onChange = (view: () => void) => { views.push(view) }
export const refresh = () => views.forEach(view => view())

export function skip(days: number) {
  saved.offset += days * 24 * HOUR
  persist()
  refresh()
}
export function reset() {
  try { localStorage.removeItem(KEY) } catch { /* see load() */ }
  location.reload()
}
/** The order at the checkout, so a reload returns to it. */
export function atCheckout(id: string) {
  if (saved.checkout === id) return
  saved.checkout = id
  persist()
}
/** Test data that cannot be drawn is cleared once, so a damaged copy never leaves a dead page. */
export function start(draw: () => void) {
  try {
    draw()
    sessionStorage.removeItem(KEY)
  } catch (error) {
    if (sessionStorage.getItem(KEY)) throw error
    sessionStorage.setItem(KEY, 'cleared')
    reset()
  }
}
export function remember(reminder: string) {
  saved.reminder = reminder
  persist()
}
export function download(file: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = file
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
