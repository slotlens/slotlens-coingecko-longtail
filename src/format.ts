import type { Num } from './api'

// null stays null: callers render it as missing, never as 0.
export function num(v: Num | undefined): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : null
}

export const MISSING = '—'

// The API can represent flags as 0 or 1. Only 1 and true indicate a set flag.
export function flag(v: boolean | number | null | undefined): boolean {
  return v === true || v === 1
}

export function int(v: Num | undefined): string {
  const n = num(v)
  return n === null ? MISSING : Math.round(n).toLocaleString('en-US')
}

export function bps(v: Num | undefined, digits = 1): string {
  const n = num(v)
  if (n === null) return MISSING
  const s = n.toFixed(digits)
  const zero = /^-?0\.?0*$/.test(s)
  return `${n > 0 && !zero ? '+' : ''}${zero ? s.replace('-', '') : s} bps`
}

// bpsPct shows a size in basis points as a percent, without sign: 68.8 → "0.69%".
export function bpsPct(v: Num | undefined): string {
  const n = num(v)
  return n === null ? MISSING : `${(Math.abs(n) / 100).toFixed(2)}%`
}

// bpsUsd is a basis-point gap in dollars on an amount, without sign, to the cent.
export function bpsUsd(v: Num | undefined, amount: Num | undefined): string {
  const n = num(v)
  const a = num(amount)
  if (n === null || a === null) return MISSING
  const x = (Math.abs(n) / 10000) * a
  return x < 0.005 ? 'under $0.01' : x < 1000 ? `$${x.toFixed(2)}` : usd(x)
}

// usdPrice formats a per-token USD price to 4 significant digits, for tiny
// and large prices alike: $0.01234, $1.234, $1,234.
export function usdPrice(v: Num | undefined): string {
  const n = num(v)
  return n === null ? MISSING : `$${n.toLocaleString('en-US', { minimumSignificantDigits: 4, maximumSignificantDigits: 4 })}`
}

export function usd(v: Num | undefined): string {
  const n = num(v)
  if (n === null) return MISSING
  if (Math.abs(n) >= 1000) return `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
  if (Math.abs(n) >= 1) return `$${n.toFixed(2)}`
  return `$${n.toPrecision(3)}`
}

export function pct(part: Num, whole: Num): string {
  const a = num(part)
  const b = num(whole)
  if (a === null || b === null || b === 0) return MISSING
  return `${((100 * a) / b).toFixed(1)}%`
}

export function short(addr: string, n = 6): string {
  return addr.length > n + 2 ? `${addr.slice(0, n)}…` : addr
}

export function utc(ts: string): string {
  // API timestamps are in UTC.
  return ts.replace(/\.\d+$/, '').replace('T', ' ') + ' UTC'
}

export const CLASS_LABEL: Record<string, string> = {
  crypto: 'Crypto',
  tokenized_equity: 'Tokenized equity',
  unknown: 'Unknown',
}

export const SIZE_LABEL: Record<string, string> = {
  lt100: 'Under $100',
  '100_1k': '$100 to 1k',
  '1k_10k': '$1k to 10k',
  '10k_up': '$10k and up',
}
