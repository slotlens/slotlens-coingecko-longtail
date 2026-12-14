// The public API returns 64-bit counts and decimals as strings, floats as
// numbers, and unknown values as null. Never coerce null to 0.
export type Num = number | string | null

export interface Window {
  from: number
  to: number
  label: string
}

// The dashboard dataset. loadDashboardWindow replaces these values with the
// window of the latest metrics run (GET /api/v1/window) before the app renders,
// so a re-index or backfill needs no frontend change. The values below are the
// Dec 7–8 window, kept as a fallback.
export const DASHBOARD: Window = { from: 1796607780, to: 1796694180, label: windowLabel(1796607780, 1796694180) }

// "Dec 7 01:43 to Dec 8 01:43 UTC · 24 h"
export function windowLabel(from: number, to: number): string {
  const fmt = (s: number) => {
    const d = new Date(s * 1000)
    const month = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })
    const hm = d.toISOString().slice(11, 16)
    return `${month} ${d.getUTCDate()} ${hm}`
  }
  return `${fmt(from)} to ${fmt(to)} UTC · ${durationLabel(from, to)}`
}

// A window's length in whole hours, e.g. "24h". Shared by every window label.
export function durationLabel(from: number, to: number): string {
  return `${Math.round((to - from) / 3600)}h`
}

export interface Span {
  from: number
  to: number
}

export function validSpan(s: Span | undefined): s is Span {
  return !!s && Number.isInteger(s.from) && Number.isInteger(s.to) && s.to > s.from
}

// The window a page was linked with (?from=…&to=…, unix seconds), such as a
// demo wallet's own collection window, or the dashboard window when the link
// carries none or an invalid one.
export function linkedWindow(params: URLSearchParams): Window {
  const s = { from: Number(params.get('from')), to: Number(params.get('to')) }
  if (!params.has('from') || !params.has('to') || !validSpan(s)) return DASHBOARD
  return { ...s, label: windowLabel(s.from, s.to) }
}

// Loads the live windows and applies the dashboard one. Returns each demo
// wallet's stored span (see wallets.ts), or {} when the route is unavailable.
export async function loadDashboardWindow(): Promise<Record<string, Span>> {
  try {
    const w = await get<Span & { wallets?: Record<string, Span> }>(apiPath('window'))
    if (validSpan(w)) {
      Object.assign(DASHBOARD, { from: w.from, to: w.to, label: windowLabel(w.from, w.to) })
    } else {
      console.warn('SlotLens: /api/v1/window returned an invalid window; using the built-in one')
    }
    return w.wallets ?? {}
  } catch (err) {
    console.warn('SlotLens: could not load the data window; using the built-in one', err)
    return {}
  }
}

// GET /api/v1/summary: the Tokens and Venues hero numbers.
export interface Summary {
  tokens: { median_total_cost_mid_bps: number | null; swaps: Num }
  venues: { median_gap_vs_cheapest_bps: number | null; swaps: Num }
}

export interface TokenMetadata {
  mint: string
  symbol: string | null
  symbol_source: 'onchain' | 'coingecko' | null
  image_url: string | null
  image_source: 'coingecko' | 'onchain' | null
}

export type ConfidenceGrade = 'A' | 'B' | 'C' | 'D'

export interface MintRow extends TokenMetadata {
  grade: ConfidenceGrade
  asset_class: string
  listing: string
  pools: Num
  trades: Num
  measured: Num
  price_trades: Num // swaps the cost-vs-mid median is taken over
  fee_trades: Num // swaps the fee median is taken over
  headline_trades: Num // swaps the total median is taken over
  median_cost_mid_bps: Num
  median_total_mid_bps: Num
  median_fee_bps: Num
  min_venues: Num
  max_venues: Num
  venue_trades: Num
  median_vs_best_mid_bps: Num
}

export interface CoverageRow {
  mint: string
  pool_address: string
  dex: string
  asset_class: string
  issuer_status: string
  listing: string
  trades: Num
  traded_minutes: Num
  candle_minutes: Num
  missing_minutes: Num
  single_fill_minutes: Num
  max_venues: Num
  out_of_band_trades: Num
  tx_missing_trades: Num
  fee_usd_missing_trades: Num
  dup_trades: Num
}

export interface VenueRow extends TokenMetadata {
  grade: ConfidenceGrade
  dex: string
  pool_address: string
  side: string
  trades: Num
  median_cost_mid_bps: Num
  median_fee_bps: Num
  min_venues: Num
  max_venues: Num
  venue_trades: Num
  median_vs_best_mid_bps: Num
  shared_trades: Num
  median_vs_shared_mid_bps: Num
  median_cg_value_gap_bps: Num
  per_side_share: Num
  priced_per_side: boolean | number | null
}

export type SizeBucket = 'lt100' | '100_1k' | '1k_10k' | '10k_up'

export interface RankingRow extends TokenMetadata {
  side: 'buy' | 'sell'
  size_bucket: SizeBucket
  dex: string
  pool_address: string
  trades: Num
  shared_trades: Num
  median_vs_shared_mid_bps: Num
  p25_vs_shared_mid_bps: Num
  p75_vs_shared_mid_bps: Num
  fetched_trades: Num // swaps whose transaction was read (tx_found)
  fee_trades: Num // swaps with a measured fee (fee_bps not null)
  median_fee_bps: Num
  priced_per_side: boolean | number | null
}

export interface TradeRow extends TokenMetadata {
  trade_id: string
  tx_signature: string
  block_time: string
  slot: Num
  pool_address: string
  dex: string
  trader: string
  source: string
  quote_mint: string
  quote_symbol?: string | null // single-trade endpoint only
  priced_per_side?: boolean | null // the pool's flag over the dashboard window, as on Venues
  side: string
  asset_class: string
  issuer: string
  issuer_status: string
  listing: string
  notional_usd: Num
  price_construction: string
  ref_status: string
  cost_vs_mid_bps: Num
  cost_vs_close_bps: Num
  band_gap_bps: Num
  in_band: boolean | null
  cg_value_gap_bps: Num
  minute_trades: Num
  single_fill: boolean
  venues: Num
  cost_vs_best_mid_bps: Num
  cost_vs_median_mid_bps: Num
  shared_ref_pools: Num
  cost_vs_shared_mid_bps: Num
  tx_found: boolean
  fee_payer: string | null // null when tx_found is false
  fee_payer_is_trader: boolean | null
  sig_legs: Num
  fee_lamports_alloc: Num
  fee_usd_alloc: Num
  fee_bps: Num
  total_cost_mid_bps: Num
  total_cost_bps: Num
  sol_usd_lag_min: Num
  dup_group_size: Num
  dup_trade_ids: string[] | null
}

export interface WalletCostRow {
  hour: string
  trades: Num
  measured: Num
  price_trades: Num // swaps the cost-vs-mid median is taken over
  fee_trades: Num // swaps the fee median is taken over
  headline_trades: Num // swaps the total median is taken over
  median_cost_mid_bps: Num
  median_total_mid_bps: Num
  median_fee_bps: Num
}

export interface AttemptRow {
  wallet: string
  hour: string
  window_from: string
  window_to: string
  signed_txs: Num
  failed_txs: Num
  failure_rate: Num
  fee_lamports_failed: Num
  fee_lamports_success: Num
  fee_usd_failed: Num
  fee_usd_success: Num
  fee_usd_missing: Num
}

export type Candle = Record<string, unknown>

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function apiPath(path: string, params: Record<string, string | number | undefined> = {}): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v))
  const s = q.toString()
  return `/api/v1/${path}${s ? `?${s}` : ''}`
}

export async function get<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  if (!res.ok) {
    let message = `HTTP ${res.status}`
    try {
      const body = await res.json()
      if (body && typeof body.error === 'string') message = body.error
    } catch {
      /* keep the status text */
    }
    throw new ApiError(res.status, message)
  }
  return res.json() as Promise<T>
}

// Reads every page of a list route (limit 500, offset += rows received).
export async function getAll<T>(path: string, params: Record<string, string | number | undefined>, signal?: AbortSignal): Promise<T[]> {
  const out: T[] = []
  for (let offset = 0; ; ) {
    const rows = await get<T[]>(apiPath(path, { ...params, limit: 500, offset }), signal)
    out.push(...rows)
    if (rows.length < 500) return out
    offset += rows.length
  }
}
