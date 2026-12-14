import { DASHBOARD, apiPath, get, getAll, type AttemptRow, type CoverageRow, type MintRow, type Summary, type VenueRow } from '../api'
import { CLASS_LABEL, flag, int, num, pct } from '../format'
import { useState } from 'react'
import { useLoad } from '../hooks'
import { ApiAttribution, Badge, Bps, ConfidenceLabel, Grade, HELP, Hero, InfoLabel, Int, Intro, Metric, methodologyHref, Missing, Panel, RefTip, SECTION, Segmented, Status, Term, Tip, Token } from '../ui'
import { DEMO_WALLETS } from '../wallets'


// What each coverage badge means, shown in the Coverage column's info tip.
const COVERAGE_HELP = (
  <>
    Why a token's numbers may be missing or not comparable.
    <dl>
      <dt>full coverage</dt><dd>nothing to flag.</dd>
      <dt>unlisted</dt><dd>CoinGecko has the token's pools (GeckoTerminal) but no coin page.</dd>
      <dt>no candle</dt><dd>share of traded minutes without the pool's CoinGecko minute candle, so those swaps have no reference price.</dd>
      <dt>priced per side</dt><dd>CoinGecko prices this pool's buys and sells separately, which shifts the measured cost.</dd>
      <dt>single venue</dt><dd>no other pool to compare against.</dd>
      <dt>issuer</dt><dd>a tokenized equity whose issuer is not on a published issuer list.</dd>
    </dl>
  </>
)

const LISTING_HELP: Record<string, string> = {
  unlisted: "CoinGecko has the token's pools (GeckoTerminal) but no coin page.",
}


interface TokenView extends MintRow {
  coverage: CoverageRow[]
  perSidePools: number
  pricedPools: number
}

function sum(rows: CoverageRow[], key: keyof CoverageRow): number | null {
  let total = 0
  for (const r of rows) {
    const n = num(r[key] as string)
    if (n === null) return null
    total += n
  }
  return total
}

function range(values: (number | null)[]): string | null {
  const v = values.filter((x): x is number => x !== null)
  if (v.length === 0) return null
  const lo = Math.min(...v)
  const hi = Math.max(...v)
  return lo.toFixed(0) === hi.toFixed(0) ? `${lo.toFixed(0)} bps` : `${lo.toFixed(0)} to ${hi.toFixed(0)} bps`
}

export default function Tokens() {
  // Read at render, not at import: main.tsx loads this module while it
  // fetches the live window.
  const W = { from: DASHBOARD.from, to: DASHBOARD.to }
  const state = useLoad('tokens', async (signal) => {
    const [mints, coverage, venues] = await Promise.all([
      getAll<MintRow>('mints', W, signal),
      getAll<CoverageRow>('tokens', W, signal),
      getAll<VenueRow>('venues', W, signal),
    ])
    const tokens: TokenView[] = mints.map((m) => {
      const pools = new Map<string, boolean | null>()
      for (const v of venues.filter((v) => v.mint === m.mint)) {
        // /venues has a row per side, each carrying the same pool flag.
        pools.set(v.pool_address, flag(v.priced_per_side))
      }
      return {
        ...m,
        coverage: coverage.filter((c) => c.mint === m.mint),
        perSidePools: [...pools.values()].filter(Boolean).length,
        pricedPools: pools.size,
      }
    })
    return { tokens, coverage }
  })

  const summary = useLoad('summary', (signal) => get<Summary>(apiPath('summary', W), signal))

  const featured = DEMO_WALLETS[0]
  const attempts = useLoad('attempts-' + featured.address, (signal) =>
    get<AttemptRow[]>(apiPath(`wallets/${featured.address}/attempts`, { from: featured.window.from, to: featured.window.to, limit: 500 }), signal),
  )

  const tokens = state.data?.tokens ?? []
  // Class filter for the Tokens table. Ranks keep their position in the full
  // list, so a filtered row still says where it stands among all tokens.
  const [cls, setCls] = useState('all')
  const classes = [...new Set(tokens.map((t) => t.asset_class))].sort()
  const ranked = tokens.map((t, i) => ({ t, rank: i + 1 })).filter(({ t }) => cls === 'all' || t.asset_class === cls)
  const coverage = state.data?.coverage ?? []
  const totalTrades = tokens.reduce((a, t) => a + (num(t.trades) ?? 0), 0)
  const measured = tokens.reduce((a, t) => a + (num(t.measured) ?? 0), 0)
  const byClass = (c: string) => range(tokens.filter((t) => t.asset_class === c).map((t) => num(t.median_cost_mid_bps)))
  const signed = (attempts.data ?? []).reduce((a, r) => a + (num(r.signed_txs) ?? 0), 0)
  const failed = (attempts.data ?? []).reduce((a, r) => a + (num(r.failed_txs) ?? 0), 0)
  const perSideTotal = tokens.reduce((a, t) => a + t.perSidePools, 0)
  const txMissing = sum(coverage, 'tx_missing_trades')
  const missingMinutes = sum(coverage, 'missing_minutes')
  const tradedMinutes = sum(coverage, 'traded_minutes')

  return (
    <>
      <Intro
        eyebrow="Long-tail execution"
        pitch={
          <>
            What did Solana swaps in long-tail tokens really cost? We measure {state.data ? `${tokens.length} ` : ''}tokens outside the top 100,
            crypto and tokenized stocks picked by their pool's daily volume within set{' '}
            <a href={methodologyHref(SECTION.selection)}>liquidity and volume bands</a>, swap by swap, against CoinGecko's
            price in the same minute.
          </>
        }
        title="How Solana swaps executed against CoinGecko prices"
        methodology={SECTION.tokens}
        tip={
          <RefTip title="CoinGecko minute mid">
            Reference = <code>(minute high + minute low) / 2</code> from the same pool's 1-minute candle. Cost = how far the swap's price was
            from it, in basis points; positive means worse than the reference. Fees are added on top for the total cost.
          </RefTip>
        }
      />

      <Hero
        label="Median swap cost vs the CoinGecko mid, fees included"
        value={summary.data?.tokens.median_total_cost_mid_bps}
        swaps={summary.data?.tokens.swaps}
        window={DASHBOARD.label}
        loading={summary.loading}
        error={summary.error}
        why="No swap with a measured total cost in this window"
      />

      <div className="kpis">
        <div className="kpi">
          <div className="kpi-label">Swaps in the window</div>
          <div className="kpi-value"><Metric loading={state.loading}>{state.data && int(totalTrades)}</Metric></div>
          <div className="kpi-sub">{state.data ? `${tokens.length} tokens, duplicates counted once` : ''}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Tokenized equities, median cost vs mid</div>
          <div className="kpi-value"><Metric loading={state.loading}>{state.data && byClass('tokenized_equity')}</Metric></div>
          <div className="kpi-sub">range of per-token medians</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Crypto, median cost vs mid</div>
          <div className="kpi-value"><Metric loading={state.loading}>{state.data && byClass('crypto')}</Metric></div>
          <div className="kpi-sub">range of per-token medians</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Failed attempts, {featured.role.toLowerCase()}</div>
          <div className="kpi-value alert"><Metric loading={attempts.loading}>{attempts.data && (signed > 0 ? pct(failed, signed) : <Missing />)}</Metric></div>
          <div className="kpi-sub">
            {attempts.data ? `${int(failed)} of ${int(signed)} attempts · ${featured.window.label}` : <Status loading={false} error={attempts.error} />}
          </div>
        </div>
      </div>

      <Panel
        id="tok"
        title="Tokens"
        note={
          <>
            <Term id="median">Median</Term> per token, <Term id="singleFill">single-fill minutes</Term> excluded. The venue column compares against the <Term id="bestMid">best other pool's mid</Term> in the same minute.
          </>
        }
        api={[apiPath('mints', W), apiPath('tokens', W), apiPath('venues', W), apiPath('summary', W)]}
        computed
      >
        <Status loading={state.loading} error={state.error} empty={state.data !== null && tokens.length === 0} />
        {classes.length > 1 && (
          <Segmented label="Filter tokens by class" value={cls} onChange={setCls}
            options={[{ value: 'all', label: `All (${tokens.length})` },
              ...classes.map((c) => ({ value: c, label: `${CLASS_LABEL[c] ?? c} (${tokens.filter((t) => t.asset_class === c).length})` }))]} />
        )}
        {tokens.length > 0 && (
          <div className="table-wrap" role="region" aria-labelledby="tok" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>
                    <InfoLabel text="#" title="Rank">Position by number of swaps in the window.</InfoLabel>
                  </th>
                  <th>Token</th>
                  <th className="c">
                    <ConfidenceLabel />
                  </th>
                  <th>Class</th>
                  <th className="r">Swaps</th>
                  <th className="r">
                    <InfoLabel text="Cost vs mid">{HELP.costVsMid}</InfoLabel>
                  </th>
                  <th className="r">
                    <InfoLabel text="Vs best of N other venues" title="Vs best of N venues">{HELP.vsBest}</InfoLabel>
                  </th>
                  <th>
                    <InfoLabel text="Coverage">{COVERAGE_HELP}</InfoLabel>
                  </th>
                  <th>
                    <span className="visually-hidden">Trades</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {ranked.map(({ t, rank }) => (
                  <TokenRow key={t.mint} t={t} rank={rank} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {tokens.length > 0 && <ApiAttribution />}
      </Panel>

      <Panel id="cov" title="Coverage and data notes">
        <Status loading={state.loading} error={state.error} />
        {state.data && (
          <dl className="stat-list">
            <div>
              <dt>Swaps priced against the same pool's CoinGecko minute candle</dt>
              <dd>{int(measured)} of {int(totalTrades)} ({pct(measured, totalTrades)})</dd>
            </div>
            <div>
              <dt>Traded minutes with no CoinGecko candle</dt>
              <dd>{missingMinutes === null ? <Missing /> : int(missingMinutes)} of {tradedMinutes === null ? <Missing /> : int(tradedMinutes)}</dd>
            </div>
            <div>
              <dt>
                <InfoLabel text="Pools priced differently for buys and sells">{HELP.perSide} They carry a "priced per side" badge.</InfoLabel>
              </dt>
              <dd>{int(perSideTotal)}</dd>
            </div>
            <div>
              <dt>
                <InfoLabel text="Swaps without a network fee">{HELP.feeScope}</InfoLabel>
              </dt>
              <dd>{txMissing === null ? <Missing /> : int(txMissing)}</dd>
            </div>
          </dl>
        )}
      </Panel>
    </>
  )
}

function TokenRow({ t, rank }: { t: TokenView; rank: number }) {
  const allPerSide = t.pricedPools > 0 && t.perSidePools === t.pricedPools
  const maxV = num(t.max_venues)
  const minV = num(t.min_venues)
  const missing = sum(t.coverage, 'missing_minutes')
  const traded = sum(t.coverage, 'traded_minutes')
  const issuer = t.coverage.find((c) => c.issuer_status)?.issuer_status
  const badges = []
  if (t.perSidePools > 0)
    badges.push(
      <Badge key="ps" tone="warn" tipTitle="Priced per side" tip={HELP.perSide}>
        {t.perSidePools} {t.perSidePools === 1 ? 'pool' : 'pools'} priced per side
      </Badge>,
    )
  if (maxV === 0) badges.push(<Badge key="sv" tip="No other pool traded this token in the window, so there is nothing to compare against.">single venue</Badge>)
  if (missing !== null && missing > 0 && traded)
    badges.push(
      <Badge key="mm" tone="info" tipTitle="No candle" tip="Share of traded minutes without the pool's own CoinGecko minute candle. Swaps in those minutes have no reference price.">
        no candle {pct(missing, traded)} of minutes
      </Badge>,
    )
  if (t.listing && t.listing !== 'listed')
    badges.push(<Badge key="ls" tip={LISTING_HELP[t.listing] ?? `CoinGecko listing status: ${t.listing}.`}>{t.listing}</Badge>)
  if (t.asset_class === 'tokenized_equity' && issuer && issuer !== 'verified')
    badges.push(<Badge key="is" tipTitle="Issuer" tip={`A tokenized equity whose issuer is ${issuer}: not on a published issuer list.`}>issuer {issuer}</Badge>)
  if (badges.length === 0) badges.push(<Badge key="ok" tone="ok" tip="Nothing to flag: the token's numbers are comparable.">full coverage</Badge>)
  const vlabel = minV === maxV ? `${maxV}` : `${minV}–${maxV}`
  return (
    <tr>
      <td className={rank === 1 ? 'rank lead' : 'rank'}>{rank}</td>
      <td>
        <Token token={t} href={`#/venues?mint=${t.mint}`} />
      </td>
      <td className="c">
        <Grade grade={t.grade} />
      </td>
      <td>{CLASS_LABEL[t.asset_class] ?? t.asset_class}</td>
      <td className="r">
        <Int v={t.trades} />
      </td>
      <td className="r">
        {num(t.median_cost_mid_bps) === null ? (
          <Bps v={t.median_cost_mid_bps} why="No same-pool candle for these swaps" />
        ) : (
          <Tip focusable title="Cost vs mid" body={
            <>
              <span className="tip-para">Median over {int(t.price_trades)} measured swaps.</span>
              {allPerSide && <span className="tip-para">{HELP.allPoolsPerSide}</span>}
            </>
          }>
            <Bps signed={!allPerSide} v={t.median_cost_mid_bps} />
          </Tip>
        )}
      </td>
      <td className="r">
        {maxV === 0 || maxV === null ? (
          <span className="muted">no other venue</span>
        ) : (
          <>
            {allPerSide && num(t.median_vs_best_mid_bps) !== null ? (
              <Tip focusable title="Vs best of N venues" body={HELP.allPoolsPerSide}>
                <Bps v={t.median_vs_best_mid_bps} />
              </Tip>
            ) : (
              <Bps signed v={t.median_vs_best_mid_bps} />
            )}
            <span className="cell-sub">vs best of {vlabel} · {int(t.venue_trades)} swaps</span>
          </>
        )}
      </td>
      <td>
        <div className="badges">{badges}</div>
      </td>
      <td>
        <a href={`#/trades?mint=${encodeURIComponent(t.mint)}`}>Trades</a>
      </td>
    </tr>
  )
}
