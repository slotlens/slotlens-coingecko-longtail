import { useCallback, useRef, useState } from 'react'
import { DASHBOARD, apiPath, get, getAll, type MintRow, type RankingRow, type SizeBucket, type Summary, type VenueRow } from '../api'
import { SIZE_LABEL, flag, int, num } from '../format'
import { go, useLoad } from '../hooks'
import { Icon } from '../icons'
import { Bps, CONFIDENCE_LABEL, ConfidenceLabel, CopyButton, ApiAttribution, feeMissing, Grade, HELP, Hero, InfoLabel, Intro, methodologyHref, MIN_TRADES, MIN_VENUES, Panel, PerSideBadge, PoolLinks, RefTip, SECTION, Segmented, Status, Term, Tip, Token, useDismiss, useMenu, VenueName } from '../ui'

const BUCKETS: SizeBucket[] = ['lt100', '100_1k', '1k_10k', '10k_up']

function sideWord(side: string, plural = false) {
  return side === 'buy' ? (plural ? 'buys' : 'buy') : plural ? 'sells' : 'sell'
}

export default function Venues({ params }: { params: URLSearchParams }) {
  // Read at render, not at import: main.tsx loads this module while it
  // fetches the live window.
  const W = { from: DASHBOARD.from, to: DASHBOARD.to }
  const picker = useRef<HTMLDivElement>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const menu = useMenu<HTMLDivElement>(pickerOpen)
  const closePicker = useCallback(() => {
    setPickerOpen(false)
    // Keep keyboard focus on the picker when it was inside the list.
    if (picker.current?.contains(document.activeElement)) picker.current.querySelector('button')?.focus()
  }, [])
  useDismiss(pickerOpen, closePicker, picker)
  const mints = useLoad('mints', (signal) => getAll<MintRow>('mints', W, signal))
  const summary = useLoad('summary', (signal) => get<Summary>(apiPath('summary', W), signal))
  const mint = params.get('mint') ?? mints.data?.[0]?.mint ?? ''
  const side = params.get('side') === 'buy' ? 'buy' : 'sell'
  const size = (BUCKETS as string[]).includes(params.get('size') ?? '') ? (params.get('size') as SizeBucket) : 'lt100'
  const set = (patch: Record<string, string>) => go('/venues', { mint, side, size, ...patch })

  const rankParams = { ...W, mint: mint || undefined, side }
  const ranks = useLoad(`rank-${mint}-${side}`, (signal) =>
    mint ? getAll<RankingRow>('rankings', rankParams, signal) : Promise.resolve([] as RankingRow[]),
  )
  const rows = ranks.data ?? []
  // A venue's grade covers the pool across both sides and all sizes, so one
  // /venues call per token gives every pool's grade.
  const venueParams = { ...W, mint: mint || undefined }
  const venues = useLoad(`venue-grades-${mint}`, (signal) =>
    mint ? getAll<VenueRow>('venues', venueParams, signal) : Promise.resolve([] as VenueRow[]),
  )
  const poolGrade = new Map((venues.data ?? []).map((v) => [v.pool_address, v.grade]))
  const selectedToken = mints.data?.find((m) => m.mint === mint) ?? rows[0] ?? { mint }
  const cell = rows.filter((r) => r.size_bucket === size)
  const eligible = cell
    .filter((r) => (num(r.shared_trades) ?? 0) >= MIN_TRADES && num(r.median_vs_shared_mid_bps) !== null)
    .sort((a, b) => num(a.median_vs_shared_mid_bps)! - num(b.median_vs_shared_mid_bps)!)
  const hidden = cell.length - eligible.length
  const cellTrades = cell.reduce((a, r) => a + (num(r.trades) ?? 0), 0)
  const rankable = (b: SizeBucket) =>
    rows.filter((r) => r.size_bucket === b && (num(r.shared_trades) ?? 0) >= MIN_TRADES && num(r.median_vs_shared_mid_bps) !== null).length >= MIN_VENUES

  return (
    <>
      <Intro
        eyebrow="Venue comparison"
        pitch="Same token, same size, different venue: see which pools executed cheapest, from past swaps."
        title="Where would this swap have been cheapest?"
        methodology={SECTION.venues}
        tip={
          <RefTip title="Shared reference">
            One shared price per token and minute = the median of the minute mids, <code>(high + low) / 2</code>, of every comparable pool (at
            least {MIN_VENUES}) that traded the token that minute. Venues are ranked by their median cost against it; a venue needs {MIN_TRADES}+
            measured swaps, and a size needs {MIN_VENUES}+ such venues.
          </RefTip>
        }
      >
        <p>
          Venues ranked by the median measured cost of past swaps in the same token, direction and size, against one <Term id="sharedMid">shared CoinGecko minute mid</Term>{' '}
          per token. This is history, not a quote. Network fees are shown beside the ranking and are not part of it.
        </p>
      </Intro>

      <Hero
        label="Median measured gap to the cheapest venue, same token, side and size"
        value={summary.data?.venues.median_gap_vs_cheapest_bps}
        swaps={summary.data?.venues.swaps}
        window={DASHBOARD.label}
        loading={summary.loading}
        error={summary.error}
        why="No size with 2+ venues of 30+ measured swaps in this window"
      />

      <form className="panel controls" aria-label="Choose a swap" onSubmit={(e) => e.preventDefault()}>
        <div className="field">
          <span id="venue-token-label" className="field-label">Token</span>
          {mints.data && mints.data.length > 0 && (
            <div ref={picker} className="token-picker"
              onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setPickerOpen(false) }}>
              <div className="picker-trigger">
                <button type="button" className="picker-name" aria-expanded={pickerOpen} aria-haspopup="listbox"
                  aria-describedby="venue-token-label"
                  onClick={() => setPickerOpen(!pickerOpen)}>
                  <Token key={mint} token={selectedToken} inPicker copy={false} />
                </button>
                <CopyButton value={mint} label="Copy mint address" />
                <Icon name="chevronDown" />
              </div>
              {pickerOpen && (
                <div ref={menu} className="options">
                  {/* Only the choices belong to the listbox. Copy actions remain separate. */}
                  <div role="listbox" aria-label="Choose token" aria-owns={mints.data.map(m => `pick-${m.mint}`).join(' ')} />
                  {mints.data.map((m, i) => (
                    <div className="option" key={m.mint}>
                      {/* Stretch the option across the row, keeping Copy a separate keyboard target. */}
                      <button type="button" id={`pick-${m.mint}`} className="picker-name" role="option" aria-selected={m.mint === mint}
                        aria-describedby={`count-${i}`} onClick={() => {
                          set({ mint: m.mint })
                          closePicker()
                        }}>
                        <Token token={m} inPicker copy={false} />
                      </button>
                      <CopyButton value={m.mint} label="Copy mint address" />
                      <span id={`count-${i}`} className="muted small">{int(m.trades)} swaps</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        <fieldset>
          <legend>Side</legend>
          <Segmented label="Side" value={side} onChange={(s) => set({ side: s })}
            options={[{ value: 'buy', label: 'Buy' }, { value: 'sell', label: 'Sell' }]} />
        </fieldset>
        <fieldset>
          <legend>Size (USD)</legend>
          <div className="pills">
            {BUCKETS.map((b) => {
              const open = !ranks.data || rankable(b)
              const button = (
                <button key={b} type="button" className={open ? 'pill' : 'pill unrankable'} aria-pressed={size === b} onClick={() => set({ size: b })}>
                  {SIZE_LABEL[b]}
                </button>
              )
              return open ? button : (
                <Tip key={b} title="Not rankable" body={`Fewer than ${MIN_VENUES} venues had ${MIN_TRADES}+ measured swaps of this size, so there is nothing to rank. You can still open it to see each venue's measured cost.`}>
                  {button}
                </Tip>
              )
            })}
          </div>
        </fieldset>
      </form>
      <Status loading={mints.loading} error={mints.error} empty={mints.data?.length === 0} />

      {mint && (
        <Panel
          id="rank"
          title={
            <>
              <Token key={mint} token={selectedToken} copy={false} />, {sideWord(side)}, {SIZE_LABEL[size].toLowerCase()}
            </>
          }
          note={
            !ranks.loading && ranks.data ? (
              <>
                {eligible.length} {eligible.length === 1 ? 'venue' : 'venues'} with {MIN_TRADES}+ measured {sideWord(side, true)} · {int(cellTrades)} swaps in
                the window ({DASHBOARD.label})
              </>
            ) : undefined
          }
          api={[apiPath('rankings', rankParams), apiPath('venues', venueParams)]}
          computed
          dashed={ranks.data !== null && eligible.length < MIN_VENUES}
        >
          <Status loading={ranks.loading} error={ranks.error} />
          {!ranks.loading && ranks.data && eligible.length >= MIN_VENUES && (
            <>
              <div className="table-wrap" role="region" aria-labelledby="rank" tabIndex={0}>
                <table>
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th className="venue-col">Venue (pool)</th>
                      <th className="c">
                        <ConfidenceLabel />
                      </th>
                      <th className="c">
                        <InfoLabel text="Measured swaps">Swaps with a shared-reference cost, outside single-fill minutes. A venue needs {MIN_TRADES}+ to be ranked.</InfoLabel>
                      </th>
                      <th className="c">
                        <InfoLabel text="Median cost vs shared mid" title="Cost vs shared mid">{HELP.sharedMid}</InfoLabel>
                      </th>
                      <th className="c">
                        <InfoLabel text="Middle half (p25 to p75)" title="Middle half">Half of the venue's measured swaps cost between these two values.</InfoLabel>
                      </th>
                      <th className="c sep">
                        <InfoLabel text="Network fee">Median per venue. {HELP.fee} Not part of the ranking.</InfoLabel>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {eligible.map((r, i) => (
                      <tr key={r.pool_address}>
                        <td className={i === 0 ? 'rank lead' : 'rank'}>{i + 1}</td>
                        <td className="venue-col">
                          <div className="venue-cell">
                            <span className="venue-name-wrap">
                              <VenueName dex={r.dex} pool={r.pool_address} />
                              <PerSideBadge flagged={r.priced_per_side} />
                            </span>
                            <PoolLinks pool={r.pool_address} />
                          </div>
                        </td>
                        <td className="c">
                          <Grade grade={poolGrade.get(r.pool_address)} />
                        </td>
                        <td className="num c">{int(r.shared_trades)}</td>
                        <td className="num c">
                          <Bps signed={!flag(r.priced_per_side)} v={r.median_vs_shared_mid_bps} />
                        </td>
                        <td className="num c">
                          <Bps signed={!flag(r.priced_per_side)} v={r.p25_vs_shared_mid_bps} /> to <Bps signed={!flag(r.priced_per_side)} v={r.p75_vs_shared_mid_bps} />
                        </td>
                        <td className="num c sep">
                          {num(r.median_fee_bps) === null ? (
                            <Bps v={r.median_fee_bps} why={feeMissing('venue', (num(r.fetched_trades) ?? 0) > 0)} />
                          ) : (
                            <Tip focusable title="Network fee" body={`Median over ${int(r.fee_trades)} of ${int(r.trades)} swaps with a measured fee.`}>
                              <Bps v={r.median_fee_bps} />
                            </Tip>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="footnotes">
                Median measured cost of past trades of this size; positive means worse than the shared reference. Venues with fewer than {MIN_TRADES}{' '}
                measured swaps in this cell are hidden{hidden > 0 ? ` (${hidden} here)` : ''}. A gap to another venue is a measured gap, not proof that a
                better price was available. Data confidence A to D is {CONFIDENCE_LABEL.toLowerCase()}; a venue's grade covers both sides and
                all sizes (<a href={methodologyHref(SECTION.confidence)}>how it is graded</a>).
              </div>
            </>
          )}
          {!ranks.loading && ranks.data && eligible.length < MIN_VENUES && (
            <div className="empty">
              <header>
                <h3>Not enough venues to rank</h3>
                <p>
                  {eligible.length === 1
                    ? `Only one venue had ${MIN_TRADES}+ measured swaps of this size in the window, so there is nothing to rank. We show its measured cost and say so, rather than guessing a cheaper venue.`
                    : `No venue had ${MIN_TRADES}+ measured swaps of this size in the window, so there is nothing to rank.`}
                </p>
              </header>
              {cell.length > 0 && (
                // Same columns as the ranked table, without rank or grade: nothing
                // is ranked here, and a venue's grade covers the pool across all
                // sides and sizes, not this size.
                <div className="table-wrap" role="region" aria-labelledby="rank" tabIndex={0}>
                  <table>
                    <thead>
                      <tr>
                        <th className="venue-col">Venue (pool)</th>
                        <th className="c">
                          <InfoLabel text="Measured swaps">Swaps of this size with a shared-reference cost, outside single-fill minutes. A venue needs {MIN_TRADES}+ to be ranked.</InfoLabel>
                        </th>
                        <th className="c">
                          <InfoLabel text="Median cost vs shared mid" title="Cost vs shared mid">{HELP.sharedMid}</InfoLabel>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {cell.map((r) => (
                        <tr key={r.pool_address}>
                          <td className="venue-col">
                            <div className="venue-cell">
                              <span className="venue-name-wrap">
                                <VenueName dex={r.dex} pool={r.pool_address} />
                                <PerSideBadge flagged={r.priced_per_side} />
                              </span>
                              <PoolLinks pool={r.pool_address} />
                            </div>
                          </td>
                          <td className="num c">
                            <Tip focusable title="Measured swaps" body={`${int(r.shared_trades)} measured of ${int(r.trades)} swaps of this size.`}>
                              <span>{int(r.shared_trades)}</span>
                            </Tip>
                          </td>
                          <td className="num c">
                            <Bps v={r.median_vs_shared_mid_bps} why="No shared reference: fewer than 2 comparable pools priced the token in these minutes" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
          {cell.length > 0 && <ApiAttribution />}
        </Panel>
      )}

    </>
  )
}
