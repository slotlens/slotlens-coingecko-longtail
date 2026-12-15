import { useState } from 'react'
import { apiPath, get, type AttemptRow, type WalletCostRow } from '../api'
import { bps, int, num, pct, usd } from '../format'
import { go, hashHref, useLoad } from '../hooks'
import { BarChart } from '../chart'
import { Icon } from '../icons'
import { Addr, ApiAttribution, Bps, HELP, InfoLabel, Int, Intro, Metric, Panel, SECTION, Status, Term } from '../ui'
import { DEMO_WALLETS } from '../wallets'

export default function Wallets({ params }: { params: URLSearchParams }) {
  const wallet = DEMO_WALLETS.find((w) => w.address === params.get('w')) ?? DEMO_WALLETS[0]
  const q = { from: wallet.window.from, to: wallet.window.to, limit: 500 }
  const costsUrl = apiPath(`wallets/${wallet.address}/costs`, q)
  const attUrl = apiPath(`wallets/${wallet.address}/attempts`, q)
  const costs = useLoad(costsUrl, (s) => get<WalletCostRow[]>(costsUrl, s))
  const att = useLoad(attUrl, (s) => get<AttemptRow[]>(attUrl, s))
  const [table, setTable] = useState(false)

  const rows = att.data ?? []
  const signed = rows.reduce((a, r) => a + (num(r.signed_txs) ?? 0), 0)
  const failed = rows.reduce((a, r) => a + (num(r.failed_txs) ?? 0), 0)
  const feeFailed = rows.reduce((a, r) => a + (num(r.fee_lamports_failed) ?? 0), 0)
  const feeOk = rows.reduce((a, r) => a + (num(r.fee_lamports_success) ?? 0), 0)

  return (
    <>
      <Intro eyebrow="On-chain activity" title="Wallet execution" methodology={SECTION.wallets}>
        <p>
          Compare hourly swap costs against the CoinGecko <Term id="mid">minute mid</Term> and see what each wallet paid in fees on failed attempts.
        </p>
        <p>
          On Dec 12 UTC, the multi-venue trader had a median swap size of $201, with price references for 38% of swaps across 16 pools on four DEXes.
          The higher-failure trader had a median swap size of $150, with price references for 44% of swaps across six pools on four DEXes.
        </p>
        <p>On our roadmap: look up any wallet by address or connect your own, and follow its execution costs live and over time.</p>
        <div className="pills" role="group" aria-label="Demo wallet">
          {DEMO_WALLETS.map((w) => (
            <button key={w.address} type="button" className="pill" aria-pressed={w.address === wallet.address} onClick={() => go('/wallets', { w: w.address })}>
              {w.role}
            </button>
          ))}
        </div>
      </Intro>

      <div className="kpis">
        <div className="kpi">
          <div className="kpi-label">Wallet</div>
          <div className="kpi-value small-value">
            <Addr value={wallet.address} kind="account" />
          </div>
          <div className="kpi-sub">{wallet.window.label}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Recorded failure rate</div>
          <div className="kpi-value alert"><Metric loading={att.loading}>{att.data && pct(failed, signed)}</Metric></div>
          <div className="kpi-sub">{!att.loading && att.data ? `${int(failed)} of ${int(signed)} recorded attempts` : ''}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Fees on failed attempts</div>
          <div className="kpi-value"><Metric loading={att.loading}>{att.data && `${(feeFailed / 1e9).toFixed(3)} SOL`}</Metric></div>
          <div className="kpi-sub">{!att.loading && att.data ? `${pct(feeFailed, feeFailed + feeOk)} of all fees paid` : ''}</div>
        </div>
      </div>

      <Panel
        id="wcost"
        title="Swap cost by hour"
        note={
          <>
            <Term id="median">Median</Term> cost vs the same pool's <Term id="mid">mid</Term>, <Term id="singleFill">single-fill minutes</Term> excluded.
            Cost vs mid appears only for swaps in the 20 measured tokens with a usable pool price, so some hours have no value.
          </>
        }
        api={[costsUrl]}
        computed
      >
        <Status loading={costs.loading} error={costs.error} empty={costs.data?.length === 0} />
        {!costs.loading && costs.data && costs.data.length > 0 && (
          <>
            <BarChart
              label="Median cost vs mid (bps), positive = worse than the reference"
              signed
              points={costs.data.map((r) => ({ x: r.hour, y: num(r.median_cost_mid_bps) }))}
              format={(v) => bps(v, 1)}
            />
            <BarChart label="Swaps per hour" points={costs.data.map((r) => ({ x: r.hour, y: num(r.trades) }))} format={(v) => int(v)} height={110} />
            <button type="button" className="link" aria-expanded={table} onClick={() => setTable(!table)}>
              {table ? 'Hide table' : 'Show as table'}
            </button>
            {table && (
              <div className="table-wrap" role="region" aria-labelledby="wcost" tabIndex={0}>
                <table className="compact">
                  <thead>
                    <tr>
                      <th>Hour (UTC)</th>
                      <th className="r">Swaps</th>
                      <th className="r">
                        <InfoLabel text="Measured">Swaps with a same-pool CoinGecko minute candle, outside single-fill minutes. The cost-vs-mid median uses these.</InfoLabel>
                      </th>
                      <th className="r">
                        <InfoLabel text="Median cost vs mid" title="Cost vs mid">{HELP.costVsMid}</InfoLabel>
                      </th>
                      <th className="r">
                        <InfoLabel text="Median fee" title="Fee">{HELP.fee} The median is over the swaps whose fee was measured.</InfoLabel>
                      </th>
                      <th className="r">
                        <InfoLabel text="Median total" title="Total">Cost vs mid plus the network fee, per swap, then the median, over the swaps that have both.</InfoLabel>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {costs.data.map((r) => (
                      <tr key={r.hour}>
                        <td className="time">{r.hour.slice(0, 16)}</td>
                        <td className="r">
                          <Int v={r.trades} />
                        </td>
                        <td className="r">
                          <Int v={r.price_trades} />
                        </td>
                        <td className="r">
                          <Bps signed v={r.median_cost_mid_bps} />
                        </td>
                        <td className="r">
                          <Bps v={r.median_fee_bps} />
                        </td>
                        <td className="r">
                          <Bps signed v={r.median_total_mid_bps} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
        <a className="arrow-link" href={hashHref('/trades', { wallet: wallet.address, from: String(wallet.window.from), to: String(wallet.window.to) })}>
          This wallet's trades in its window <Icon name="arrow" />
        </a>
        {costs.data && costs.data.length > 0 && <ApiAttribution />}
      </Panel>

      <Panel id="watt" title="Failed attempts by hour" note="Failed transactions still pay base and priority fees. The recorded failure rate divides failures by the sum of recorded failures and successful swaps signed by the wallet." api={[attUrl]}
        computed>
        <Status loading={att.loading} error={att.error} empty={att.data?.length === 0} />
        {!att.loading && rows.length > 0 && (
          <>
            <BarChart alert label="Failed transactions per hour" points={rows.map((r) => ({ x: r.hour, y: num(r.failed_txs) }))} format={(v) => int(v)} height={120} />
            <p className="muted small">
              Fees on failed attempts in USD: {usd(rows.reduce((a, r) => a + (num(r.fee_usd_failed) ?? 0), 0))}
              {rows.some((r) => (num(r.fee_usd_missing) ?? 0) > 0) && ' (transactions without a SOL/USD price are left out of the USD sum)'}.
            </p>
          </>
        )}
      </Panel>
    </>
  )
}
