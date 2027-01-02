/**
 * Running cost against funds for 1,000 invited adopters in a month.
 * Prices are sourced in writeup.md. Take-up, gift size and refund behaviour are assumptions.
 */
export interface Case {
  name: string
  gifts: number          // of 1,000 invited adopters, how many give (assumption)
  shares: number         // shares per gift (assumption; the minimum is 3)
  refund: number         // share of donors who ask for unused money back (assumption)
  unmatched: number      // share of their shares that find no arrival (assumption)
  feeBp: number          // bank fee, basis points (Stripe Malaysia, from 1 Feb 2027)
  feeFixed: number       // bank fee, fixed sen
  hosting: number        // monthly hosting in sen
}

export const USD = 4.18                    // RM per US$1, market close 31 Dec 2026
export const EMAIL_PER_1000 = 0.10 * USD   // Amazon SES, US$0.10 per 1,000 emails
export const PAID_PLAN = Math.round(5 * USD * 100)  // Cloudflare Workers paid plan, US$5 a month

export const cases: Case[] = [
  { name: 'Low', gifts: 5, shares: 3, refund: 0.3, unmatched: 0.6, feeBp: 170, feeFixed: 50, hosting: PAID_PLAN },
  { name: 'Middle', gifts: 20, shares: 3, refund: 0.2, unmatched: 0.2, feeBp: 130, feeFixed: 50, hosting: 0 },
  { name: 'High', gifts: 50, shares: 5, refund: 0.1, unmatched: 0.1, feeBp: 130, feeFixed: 50, hosting: 0 }
]

export function cost(c: Case, price = 800) {
  const amount = c.shares * price
  const feeEach = Math.round(amount * c.feeBp / 10_000) + c.feeFixed
  const gross = c.gifts * amount
  const fees = c.gifts * feeEach
  const refunds = Math.round(c.gifts * c.refund * c.shares * c.unmatched * (price - feeEach / c.shares))
  const emails = 1000 + 2 * c.gifts
  const email = Math.round(emails / 1000 * EMAIL_PER_1000 * 100)
  const running = email + c.hosting
  return { amount, feeEach, gross, fees, refunds, emails, email, hosting: c.hosting, running, net: gross - fees - refunds - running }
}
