import { useState } from 'react'
import { ApiError, DASHBOARD, apiPath, get, getAll, linkedWindow, type Candle, type CoverageRow, type Num, type TradeRow, type Window } from '../api'
import { CLASS_LABEL, MISSING, bps, bpsPct, bpsUsd, flag, int, num, short, usd, usdPrice, utc } from '../format'
import { cleanInput, go, hashHref, useLoad } from '../hooks'
import { FilterCombo } from '../FilterCombo'
import { Icon } from '../icons'
import { Addr, Badge, Bps, ApiAttribution, Drawer, feeMissing, HELP, InfoLabel, Intro, IssuerStatus, Missing, Panel, PerSideBadge, PoolLinks, SECTION, Sep, SolscanLink, Status, Term, Tip, Token } from '../ui'

// Per-side pricing and single-fill minutes keep their signs but use neutral text.
function colorCost(t: TradeRow) {
  return !t.single_fill && !flag(t.priced_per_side)
}

const PAGE = 50
const SIDES = [
  { value: '', label: 'Any' },
  { value: 'buy', label: 'Buy' },
  { value: 'sell', label: 'Sell' },
]
const FILTERS = ['mint', 'pool', 'dex', 'side', 'wallet'] as const

export default function Trades({ params }: { params: URLSearchParams }) {
  const filters: Record<string, string | undefined> = {}
  for (const f of FILTERS) filters[f] = params.get(f) ?? undefined
  const offset = Math.max(0, Number(params.get('offset') ?? 0) || 0)
  const selected = params.get('id') ?? ''
  // A link can carry its own window, such as a demo wallet's collection window
  // (Wallets page); every filter, page and detail change keeps it.
  const win = linkedWindow(params)
  const own = win.from !== DASHBOARD.from || win.to !== DASHBOARD.to
  const span = own ? { from: String(win.from), to: String(win.to) } : {}
  const q = { from: win.from, to: win.to, ...filters, limit: PAGE, offset }
  const url = apiPath('trades', q)
  const state = useLoad(url, (signal) => get<TradeRow[]>(url, signal))
  // useLoad retains the last response while the new filters or page load.
  const trades = state.loading ? null : state.data
  const nav = (patch: Record<string, string | undefined>) =>
    go('/trades', { ...span, ...filters, offset: String(offset), id: selected, ...patch })
  const closeDetail = () => nav({ id: undefined })

  return (
    <>
      <Intro
        eyebrow="Execution tape"
        pitch="How did each Solana swap actually execute? Every leg's price against CoinGecko's minute price, its network fee and its transaction, also in a read-only API."
        title="Trades"
        methodology={SECTION.trades}
      >
        {own ? (
          <p>
            Every measured swap leg from {win.label}, the period this link asked for rather than the dashboard window, newest first. Open a row for
            its prices, fees and transaction. <a href={hashHref('/trades', filters)}>Show the dashboard window</a>
          </p>
        ) : (
          <p>Every measured swap leg in the window ({DASHBOARD.label}), newest first. Open a row for its prices, fees and transaction.</p>
        )}
      </Intro>
      <FilterBar filters={filters} onApply={(f) => go('/trades', { ...span, ...f })} />
      <>
        <Panel id="trades" title="Swap legs" api={[url]} computed
          note={<>Each row is one <Term id="leg">swap leg</Term>, meaning one trade in one pool. Most transactions are a single leg. Some hold several. A trading app or aggregator (such as Jupiter) may split one order across pools to get a better price, or route it through a middle token, for example ANT → SOL → USDC. Many unrelated swaps can also land in the same pool within the same slot, from different traders, bots and arbitrage. Each of those is its own transaction and its own row.</>}>
          <Status loading={state.loading} error={state.error} empty={trades?.length === 0} />
          {trades && trades.length > 0 && (
            <div className="table-wrap" role="region" aria-labelledby="trades" tabIndex={0}>
              <table className="compact">
                <thead>
                  <tr>
                    <th>Time (UTC)</th>
                    <th>Token</th>
                    <th>Side</th>
                    <th className="r">Size</th>
                    <th className="venue-col">Venue</th>
                    <th className="r">
                      <InfoLabel text="Cost vs mid">{HELP.costVsMid}</InfoLabel>
                    </th>
                    <th className="r">
                      <InfoLabel text="Vs shared mid">{HELP.sharedMid}</InfoLabel>
                    </th>
                    <th className="r">
                      <InfoLabel text="Fee">{HELP.fee}</InfoLabel>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {trades.map((t) => (
                    <tr
                      key={t.trade_id}
                      className={t.trade_id === selected ? 'clickable selected' : 'clickable'}
                      onClick={() => nav({ id: t.trade_id })}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault()
                          nav({ id: t.trade_id })
                        }
                      }}
                    >
                      <td className="time">{t.block_time.slice(5, 19)}</td>
                      <td><Token token={t} /></td>
                      <td>{t.side ? <span className={`side ${t.side}`}>{t.side}</span> : <Missing />}</td>
                      <td className="r">{usd(t.notional_usd)}</td>
                      <td className="venue-col">
                        <div className="venue-cell">
                          <span className="venue-name-wrap">
                            <span>{t.dex}</span>
                            <PerSideBadge flagged={t.priced_per_side} />
                          </span>
                          <PoolLinks pool={t.pool_address} />
                        </div>
                      </td>
                      <td className="r">
                        <Bps signed={colorCost(t)} v={t.cost_vs_mid_bps} why={`No reference: ${t.ref_status}`} />
                      </td>
                      <td className="r">
                        <Bps signed={colorCost(t)} v={t.cost_vs_shared_mid_bps} why="Fewer than 2 comparable pools priced the token this minute" />
                      </td>
                      <td className="r">
                        <Bps v={t.fee_bps} why={feeMissing('swap', !!t.tx_found)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="pager">
            {trades && trades.length > 0 ? <ApiAttribution /> : <span />}
            <div className="pager-buttons">
              <button type="button" className="btn" disabled={offset === 0} onClick={() => nav({ offset: String(Math.max(0, offset - PAGE)), id: undefined })}>
                <Icon name="chevronLeft" /> Newer
              </button>
              {trades && trades.length > 0 && (
                <span className="rows">Rows {int(offset + 1)}–{int(offset + trades.length)}</span>
              )}
              <button
                type="button"
                className="btn"
                disabled={(trades?.length ?? 0) < PAGE}
                onClick={() => nav({ offset: String(offset + PAGE), id: undefined })}
              >
                Older <Icon name="chevronRight" />
              </button>
            </div>
          </div>
        </Panel>
        {selected && (
          <Drawer label="Trade detail" onClose={closeDetail}>
            <TradeDetail id={selected} win={win} onClose={closeDetail} />
          </Drawer>
        )}
      </>
    </>
  )
}

function FilterBar({ filters, onApply }: { filters: Record<string, string | undefined>; onApply: (f: Record<string, string | undefined>) => void }) {
  const [draft, setDraft] = useState(filters)
  // Suggestions for the DEX field: every DEX with coverage in the window, from
  // the same /tokens rows the Tokens tab reads. Free typing still works and
  // matches any DEX ID that contains the text; if the list can't load, the
  // field is a plain text box.
  const dexes = useLoad('dex-options', (signal) =>
    getAll<CoverageRow>('tokens', { from: DASHBOARD.from, to: DASHBOARD.to }, signal).then((rows) => [...new Set(rows.map((r) => r.dex))].sort()),
  )
  const labels: Record<string, string> = { mint: 'Token mint', pool: 'Pool', dex: 'DEX', side: 'Side', wallet: 'Trader wallet' }
  return (
    <form
      className="panel filters"
      aria-label="Filter trades"
      onSubmit={(e) => {
        e.preventDefault()
        const clean: Record<string, string | undefined> = {}
        for (const f of FILTERS) clean[f] = draft[f] && cleanInput(draft[f], f === 'dex' || f === 'side' ? 'name' : 'address')
        setDraft(clean)
        onApply(clean)
      }}
    >
      {FILTERS.map((f) => (
        <div className="field" key={f}>
          <label id={`f-${f}-label`} htmlFor={`f-${f}`}>{labels[f]}</label>
          {f === 'side' || f === 'dex' ? (
            <FilterCombo name={f} value={draft[f] ?? ''}
              options={f === 'side' ? SIDES : (dexes.data ?? []).map(d => ({ value: d, label: d }))}
              placeholder={f === 'dex' ? 'e.g. pump, raydium…' : undefined}
              onChange={value => setDraft({ ...draft, [f]: value || undefined })} />
          ) : (
            <input
              id={`f-${f}`} name={f} autoComplete="off" autoCapitalize="none"
              value={draft[f] ?? ''} placeholder="address…"
              spellCheck={false}
              onChange={(e) => setDraft({ ...draft, [f]: e.target.value || undefined })}
            />
          )}
        </div>
      ))}
      <div className="field">
        <div className="actions">
          <button type="submit" className="btn primary">
            Apply
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setDraft({})
              onApply({})
            }}
          >
            Clear
          </button>
        </div>
      </div>
    </form>
  )
}

// The live candle route exists only when the server runs with the CoinGecko
// proxy enabled; otherwise the mux answers a plain-text 404 (no JSON error).
function candleError(e: Error): string {
  if (e instanceof ApiError) {
    if (e.status === 404 && e.message === 'HTTP 404') return 'live candle lookups are turned off on this server.'
    if (e.status === 404) return 'CoinGecko has no candle for this pool and minute (or the minute is older than 30 days).'
    if (e.status === 429) return 'rate limited to protect the shared CoinGecko budget; try again in a minute.'
  }
  return e.message
}

// Row is one label and value of a detail list. In a list with the
// with-links class, links go in a right-hand icon column so the icons line
// up across rows; a row without links spans that column.
// livePrices works out the live candle's mid and the swap's price per token,
// recovered from the stored gap: gap = sgn × (price / mid − 1) × 10,000, so
// price = mid × (1 + sgn × gap / 10,000), sgn +1 for a buy and −1 for a sell.
// It also says the result in one plain sentence for the row's tip.
function livePrices(candle: Candle, trade: TradeRow) {
  const high = num(candle.high_usd as Num)
  const low = num(candle.low_usd as Num)
  const gap = num(trade.cost_vs_mid_bps)
  const mid = high === null || low === null ? null : (high + low) / 2
  const sgn = trade.side === 'buy' ? 1 : trade.side === 'sell' ? -1 : null
  const price = mid === null || gap === null || sgn === null ? null : mid * (1 + (sgn * gap) / 10000)
  let sentence = 'The trade price is worked out from the same-pool mid and the measured gap.'
  if (mid !== null && price !== null && mid > 0) {
    const diff = ((price - mid) / mid) * 100
    const verb = trade.side === 'buy' ? 'paid' : 'received'
    const rel = Math.abs(diff) < 0.005 ? 'about the same' : `about ${Math.abs(diff) < 0.1 ? Math.abs(diff).toFixed(2) : Math.abs(diff).toFixed(1)}% ${diff > 0 ? 'more' : 'less'}`
    sentence = `On this ${trade.side}, the trader ${verb} ${usdPrice(price)} per token against a mid of ${usdPrice(mid)}, ${rel}.`
  }
  return { mid, price, sentence }
}

function LivePrices({ candle, trade }: { candle: Candle; trade: TradeRow }) {
  const { mid, price } = livePrices(candle, trade)
  return (
    <>
      <span className="nowrap">Same-pool mid <span className="mono">{mid === null ? <Missing why="The live candle has no high or low" /> : usdPrice(mid)}</span></span>
      <Sep />
      <span className="nowrap">Approx. trade price <span className="mono">{price === null ? <Missing why="No stored gap vs the same-pool mid" /> : usdPrice(price)}</span></span>
    </>
  )
}

// bandGapText says how far a swap's price fell outside the minute's range:
// band_gap_bps is + above the high and − below the low.
function bandGapText(v: Num) {
  const n = num(v)
  if (n === null) return 'Distance not measured.'
  return `${bps(Math.abs(n))} ${n > 0 ? 'above the minute high' : 'below the minute low'}.`
}

// gapSize says a gap both ways a newcomer reads it: "0.69% (69 bps)".
function gapSize(bps: number) {
  const a = Math.abs(bps)
  return `${bpsPct(a)} (${a < 10 ? a.toFixed(1) : Math.round(a)} bps)`
}

const QUOTE_CAVEAT = "That's a measured gap, not a quote: that pool may not have had enough liquidity for this size."

// gapSummary puts the headline gap and the best other venue into plain words,
// following methodology §7: a measured gap, never a loss or a saving. The
// second sentence compares the best other pool's mid with this pool's:
// (vs best mid) − (vs same-pool mid). Null when there is no headline gap.
function gapSummary(t: TradeRow): string | null {
  const g = num(t.cost_vs_mid_bps)
  if (g === null || (t.side !== 'buy' && t.side !== 'sell')) return null
  const buy = t.side === 'buy'
  const mid = 'the midpoint of its own pool\'s price that minute'
  const first =
    Math.abs(g) < 0.05 ? `This ${t.side} matched ${mid}.`
      : g > 0 ? `This ${t.side} ${buy ? 'paid' : 'received'} ${gapSize(g)} ${buy ? 'more' : 'less'} than ${mid}.`
        : `This ${t.side} got a price ${gapSize(g)} better than ${mid}.`
  const n = num(t.venues)
  const best = num(t.cost_vs_best_mid_bps)
  if (!n || best === null) return first
  const token = t.symbol || 'this token'
  const who = buy ? 'buyer' : 'seller'
  const d = best - g
  if (n === 1) {
    const other = `The one other pool trading ${token} that minute`
    if (d <= 0) return `${first} ${other} did not have a better mid for a ${who} than this pool's.`
    return `${first} ${other} (vs best mid) had a mid about ${gapSize(d)} better for a ${who} than this pool's mid. ${QUOTE_CAVEAT}`
  }
  const pools = `Among the ${n} other pools trading ${token} that minute`
  if (d <= 0) return `${first} ${pools}, none had a better mid for a ${who} than this pool's.`
  return `${first} ${pools}, the best one (vs best mid) had a mid about ${gapSize(d)} better for a ${who} than this pool's mid. ${QUOTE_CAVEAT}`
}

// SIGN_NOTE says which way the price gaps point.
const SIGN_NOTE = 'Positive means a worse price than the reference: more paid on a buy, less received on a sell. Negative means a better price.'

function Row({ k, children, links }: { k: React.ReactNode; children: React.ReactNode; links?: React.ReactNode }) {
  return (
    <>
      <dt>{k}</dt>
      <dd className={links ? undefined : 'span-links'}>{children}</dd>
      {links && <dd className="kv-links">{links}</dd>}
    </>
  )
}

function TradeDetail({ id, win, onClose }: { id: string; win: Window; onClose: () => void }) {
  // The window sets the period the pool's priced-per-side flag covers.
  const url = apiPath(`trades/${encodeURIComponent(id)}`, { from: win.from, to: win.to })
  const s = useLoad(url, (signal) => get<TradeRow>(url, signal))
  const [candle, setCandle] = useState<{ data?: Candle; error?: string; loading?: boolean }>({})
  const t = s.loading ? null : s.data
  const venues = num(t?.venues ?? null)
  return (
    <Panel
      id="detail"
      title="Trade detail"
      api={[url, apiPath(`coingecko/trades/${encodeURIComponent(id)}/candle`)]}
      note={
        <button type="button" className="link" onClick={onClose}>
          Close
        </button>
      }
    >
      <Status loading={s.loading} error={s.error} />
      {t && (
        <>
          <dl className="kv with-links">
            <Row k="Time">{utc(t.block_time)}</Row>
            <Row k="Transaction" links={t.tx_signature && <SolscanLink value={t.tx_signature} kind="tx" />}>
              <Addr value={t.tx_signature} kind="tx" solscan={false} />
            </Row>
            <Row k="Slot">{int(t.slot)}</Row>
            <Row k="Token" links={t.mint && <SolscanLink value={t.mint} kind="token" />}>
              <Token key={t.mint} token={t} showAddress />
            </Row>
            <Row k="Class">
              {CLASS_LABEL[t.asset_class] ?? t.asset_class}
              {t.issuer && <><Sep /><IssuerStatus issuer={t.issuer} status={t.issuer_status} /></>}
            </Row>
            <Row k="Side and size">
              {t.side || <Missing />}<Sep />{usd(t.notional_usd)}
            </Row>
            <Row k="Venue" links={t.pool_address && <PoolLinks pool={t.pool_address} />}>
              {t.dex}<Sep /><Addr value={t.pool_address} kind="account" solscan={false} />
              {flag(t.priced_per_side) && <span className="kv-sub"><PerSideBadge flagged={t.priced_per_side} /></span>}
            </Row>
            <Row k="Pair">
              {t.mint && t.quote_mint ? <>{t.symbol || short(t.mint)} / {t.quote_symbol || short(t.quote_mint)}</> : <Missing why="No measured token for this swap" />}
            </Row>
            <Row k="Trader" links={t.trader && <SolscanLink value={t.trader} kind="account" />}>
              <Addr value={t.trader} kind="account" solscan={false} />
            </Row>
          </dl>
          <div className="kv-section">
          <h3><InfoLabel text="Measured price gaps">{SIGN_NOTE}</InfoLabel></h3>
          <p className="kv-note">Positive = worse price than the reference.</p>
          <dl className="kv fixed">
            <Row k={<InfoLabel text="Vs same-pool mid">{HELP.costVsMid} This is the headline cost used across the dashboard.</InfoLabel>}>
              <span className="headline-value"><Bps signed={colorCost(t)} v={t.cost_vs_mid_bps} why={`No reference: ${t.ref_status}`} /></span>
              {num(t.cost_vs_mid_bps) !== null && num(t.notional_usd) !== null && (
                <span className="kv-sub">{bpsPct(t.cost_vs_mid_bps)}<Sep />≈ {bpsUsd(t.cost_vs_mid_bps, t.notional_usd)}</span>
              )}
              {t.single_fill && <span className="kv-sub"><Badge tone="info">single-fill minute, excluded from medians</Badge></span>}
            </Row>
          </dl>
          <h4 className="kv-group">For reference</h4>
          <dl className="kv fixed">
            <Row k={<InfoLabel text="Vs same-pool close">{HELP.vsClose}</InfoLabel>}>
              <Bps signed={colorCost(t)} v={t.cost_vs_close_bps} />
            </Row>
            <Row k={<InfoLabel text="Vs shared mid">{HELP.sharedMid}</InfoLabel>}>
              <Bps signed={colorCost(t)} v={t.cost_vs_shared_mid_bps} why="Fewer than 2 comparable pools priced the token this minute" />
              <span className="kv-sub">{int(t.shared_ref_pools)} pools in the reference</span>
            </Row>
            <Row k={<InfoLabel text="Vs best mid">{HELP.vsBest}</InfoLabel>}>
              {venues === 0 ? <span className="muted">no other venue this minute</span> : (
                <>
                  <Bps signed={colorCost(t)} v={t.cost_vs_best_mid_bps} />
                  <span className="kv-sub">best of {venues ?? '?'} other {venues === 1 ? 'venue' : 'venues'}</span>
                </>
              )}
            </Row>
            <Row k={<InfoLabel text="Outside the minute range">{HELP.outsideRange}</InfoLabel>}>
              {flag(t.priced_per_side) ? (
                <Tip focusable title="Not meaningful here" body={`CoinGecko prices this pool's buys and sells differently, which shifts each trade's price by about the value gap (${bps(t.cg_value_gap_bps, 2)} here). So whether it fell outside the minute range isn't meaningful for this pool.`}>
                  <span className="muted tip-anchor-text">not meaningful in a pool priced per side</span>
                </Tip>
              ) : t.in_band === null ? <Missing /> : t.in_band ? 'no' : (
                <Tip focusable title="Outside the range" body={bandGapText(t.band_gap_bps)}>
                  <span className="tip-anchor-text">yes</span>
                </Tip>
              )}
            </Row>
            <Row k={<InfoLabel text="CoinGecko value gap">{HELP.cgValueGap}</InfoLabel>}>
              <Bps v={t.cg_value_gap_bps} digits={2} />
            </Row>
          </dl>
          {gapSummary(t) && (
            <p className="kv-plain">
              <strong>In plain words.</strong> {gapSummary(t)}
            </p>
          )}
          </div>
          <div className="kv-section">
          <h3><InfoLabel text="Network fee (separate from price)" title="Network fee">{HELP.fee}</InfoLabel></h3>
          <dl className="kv fixed">
            {!t.tx_found ? (
              <Row k="Fee">
                {/* The reason is in the note below, so the dash carries no tip. */}
                <span className="missing">{MISSING}</span> Not measured
              </Row>
            ) : (
              <>
                <Row k="This leg's share">
                  {num(t.fee_lamports_alloc) === null ? <Missing /> : `${(num(t.fee_lamports_alloc)! / 1e9).toFixed(9)} SOL`} ·{' '}
                  {usd(t.fee_usd_alloc)}<Sep /><Bps v={t.fee_bps} why={HELP.feeNoUsd} />
                </Row>
                <Row k="Split across">
                  {int(t.sig_legs)} {num(t.sig_legs) === 1 ? 'leg' : 'legs'} in the signature
                </Row>
                <Row k={<InfoLabel text="Fee payer is trader">{HELP.feePayer}</InfoLabel>}>{t.fee_payer_is_trader === null ? <Missing /> : t.fee_payer_is_trader ? 'yes' : 'no'}</Row>
                <Row k="Total: same-pool mid + fee">
                  <Bps signed={colorCost(t)} v={t.total_cost_mid_bps} />
                </Row>
              </>
            )}
          </dl>
          {!t.tx_found && (
            <div className="kv-aside">
              <p>This swap isn't in the token's busiest SOL or USDC pool, the only one whose transactions we read.</p>
              <p>Wider fee coverage is on our roadmap.</p>
            </div>
          )}
          </div>
          {num(t.dup_group_size) !== null && num(t.dup_group_size)! > 1 && (
            <p className="muted small">
              CoinGecko reported this swap under {int(t.dup_group_size)} trade ids; it is counted once. Others: {(t.dup_trade_ids ?? []).join(', ')}
            </p>
          )}
          <div className="kv-section extra">
          <h3>CoinGecko candle for this minute</h3>
          <p className="kv-note">
            Optional context. The CoinGecko price candle (open, high, low, close) for the minute of this trade, fetched on request through our server
            and not stored. Our analysis is in the sections above.
          </p>
          {!candle.data && (
            <button
              type="button"
              className="btn"
              disabled={candle.loading}
              onClick={() => {
                setCandle({ loading: true })
                get<Candle>(apiPath(`coingecko/trades/${encodeURIComponent(id)}/candle`)).then(
                  (data) => setCandle({ data }),
                  (e: Error) => setCandle({ error: candleError(e) }),
                )
              }}
            >
              {candle.loading ? 'Loading…' : 'Load from CoinGecko'}
            </button>
          )}
          <Status loading={false} error={candle.error ?? null} errorLabel="CoinGecko lookup unavailable" />
          {candle.data && (
            <>
              <dl className="kv">
                {(['open_usd', 'high_usd', 'low_usd', 'close_usd'] as const).map((k) => (
                  <Row key={k} k={k.replace('_usd', ' (USD)')}>
                    <span className="mono">{candle.data![k] === null || candle.data![k] === undefined ? <Missing /> : String(candle.data![k])}</span>
                  </Row>
                ))}
                <Row k={<InfoLabel text="Prices"><span className="tip-para">{livePrices(candle.data, t).sentence}</span><span className="tip-para">Approx. trade price = same-pool mid adjusted by this trade's measured gap.</span></InfoLabel>}>
                  <LivePrices candle={candle.data} trade={t} />
                </Row>
              </dl>
              <p className="muted small">
                Fetched now; CoinGecko may have revised the candle since our metrics ran. Price data by{' '}
                <a href="https://www.geckoterminal.com" target="_blank" rel="noreferrer noopener">
                  GeckoTerminal
                </a>
                .
              </p>
            </>
          )}
          </div>
          <ApiAttribution />
        </>
      )}
    </Panel>
  )
}
