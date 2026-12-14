import { useEffect, useState, type ReactNode } from 'react'
import { GLOSSARY, GRADE_PER_SIDE, GRADE_RULE, gradeClass, gradeId, GRADES, Intro, methodologyHref, MIN_TRADES, MIN_VENUES, SECTION, Term, termId, type TermId } from '../ui'

// One section per dashboard tab, between the shared basics and the shared
// data confidence and sources. The info tips on each tab say what a column
// is; this page says how it is built and how to read it.
const CONTENTS: [string, string][] = [
  [SECTION.basics, 'The basics'],
  [SECTION.tokens, 'Tokens'],
  [SECTION.venues, 'Venues'],
  [SECTION.trades, 'Trades'],
  [SECTION.wallets, 'Wallets'],
  [SECTION.confidence, 'Data confidence'],
  [SECTION.sources, 'Data and sources'],
  [SECTION.glossary, 'Glossary'],
]

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id}>
      <h2>{title}</h2>
      {children}
    </section>
  )
}

// The issuer lists behind "verified": the URLs cmd/issuer-lists fetches
// (backpackURL, xstocksURL). A Go test there fails if these drift apart.
const ISSUER_LISTS = [
  { issuer: 'Backpack', url: 'https://backpack.exchange/tokenized-stocks/assets' },
  { issuer: 'xStocks', url: 'https://api.xstocks.fi/api/v2/public/assets' },
]

// Links from elsewhere (a tab's "Methodology" link, a grade badge) arrive with
// ?at=<id> (see methodologyHref): scroll that part into view, and mark a grade line.
export default function Methodology({ params }: { params: URLSearchParams }) {
  const at = params.get('at')
  useEffect(() => {
    const el = at ? document.getElementById(at) : null
    if (!el) { window.scrollTo(0, 0); return }
    const section = el.tagName === 'SECTION'
    if (section) el.classList.add('target')
    const scroll = () => el.scrollIntoView({ block: section || el.classList.contains('subsection') ? 'start' : 'center' })
    scroll()
    // Web fonts can finish loading after the first scroll and reflow the text above,
    // which leaves the target off by a few lines: scroll again once they are in.
    let live = true
    document.fonts.ready.then(() => { if (live) scroll() })
    return () => {
      live = false
      if (section) el.classList.remove('target')
    }
  }, [at])
  const current = useCurrentSection(at)
  return (
    <>
      <Intro eyebrow="Documentation" title="Methodology">
        <p>How SlotLens measures Solana swap execution against CoinGecko prices, one section per tab. Every number on this site is computed by SlotLens.</p>
      </Intro>
      <div className="doc">
      <nav className="toc" aria-label="On this page">
        <span className="toc-title">On this page</span>
        {CONTENTS.map(([id, label]) => (
          <a key={id} href={methodologyHref(id)} aria-current={current === id ? 'location' : undefined}>
            {label}
          </a>
        ))}
      </nav>
      <article className="panel prose">
        <Section id={SECTION.basics} title="The basics">
          <p>
            For each swap we compute the price the trader actually got from the token amounts, and compare it with a <Term id="reference">reference price</Term>: CoinGecko's <Term id="mid">minute mid</Term>,{' '}
            <code className="nowrap">(high + low) / 2</code> of the pool's 1-minute <Term id="candle">candle</Term>. The gap is the swap's cost, in <Term id="bps">basis points</Term> (1 bp = 0.01%). It is side-signed:
            positive means the trader got a worse price than the reference (paid more on a buy, received less on a sell), negative means better.
          </p>
          <ul>
            <li>
              A cost is a measured deviation from a reference price, not proof of MEV, routing inefficiency or avoidable loss.
            </li>
            <li>
              <Term id="median">Medians</Term> leave out <Term id="singleFill">single-fill minutes</Term>: when a pool traded only once in a minute, its candle is that swap, and the cost would read close to zero by construction.
            </li>
            <li>A dash (—) means the value was not measured. Zero is a measurement, so we never show a missing value as 0.</li>
          </ul>
        </Section>

        <Section id={SECTION.tokens} title="Tokens">
          <p>
            Each row is one long-tail token (outside CoinGecko's top 100) and the median cost of its swaps against the same pool's minute mid. The headline
            number at the top adds each swap's <Term id="fee">network fee</Term> before taking the median, so it is the all-in cost.
          </p>
          <p>
            "Vs best of N other venues" compares each swap with the <Term id="bestMid">best mid</Term> among the token's other comparable <Term id="venue">pools</Term> (quoted in SOL or a USD stablecoin)
            that traded in the same minute. N changes from minute to minute, so it is shown with every number. Adding a venue can only improve the
            best observed reference, so compare numbers with a similar N.
          </p>
          <p>
            Coverage badges flag why a token's numbers may be missing or not comparable: no CoinGecko candle for some minutes, no other pool to compare
            with, a token CoinGecko lists only through its pools, a tokenized stock whose issuer is not on a published list, or a pool CoinGecko prices
            differently for buys and sells. That last case often means the pool's fee is built into CoinGecko's price, which can shift the measured cost.
          </p>
          <div id={SECTION.issuers} className={at === SECTION.issuers ? 'subsection target' : 'subsection'}>
          <h3>Tokenized stock issuers</h3>
          <p>
            A token is marked <em>verified</em> when its mint address is on the issuer's own published list of
            Solana tokens, read from the issuer (today Backpack and xStocks) and refreshed periodically. When only the mint's on-chain authority key matches a
            key the issuer uses, it is marked <em>unverified</em>: whoever creates a token can set that key, so a match is a hint, not proof. Token names
            and tickers are never used to decide. The lists we check against:
          </p>
          <ul>
            {ISSUER_LISTS.map(l => (
              <li key={l.issuer}>{l.issuer}: <a href={l.url} target="_blank" rel="noreferrer">{l.url}</a></li>
            ))}
          </ul>
          </div>
        </Section>

        <Section id={SECTION.venues} title="Venues">
          <p>
            For a token, a side and a trade size, Venues ranks the pools by the median cost of their past swaps against one <Term id="sharedMid">shared reference</Term>: for each
            minute, the median of the minute mids of every comparable pool that priced the token, traded pool included. Using one shared price, instead
            of each pool's own candle, puts every venue on the same yardstick.
          </p>
          <ul>
            <li>
              A shared reference needs at least {MIN_VENUES} pools pricing the token that minute. A venue needs {MIN_TRADES}+ such swaps to be ranked, and a
              size needs {MIN_VENUES}+ such venues. Otherwise we say "not enough venues to rank" rather than guess.
            </li>
            <li>The middle half (p25 to p75) shows how spread out a venue's costs were; a narrow range means its past costs were more consistent.</li>
            <li>Network fees are shown beside the ranking, never inside it: the sender sets the fee (base plus priority), not the venue.</li>
            <li>The ranking is past measured cost, not a quote and not a routing recommendation.</li>
          </ul>
        </Section>

        <Section id={SECTION.trades} title="Trades">
          <p>
            Trades lists every measured swap leg, newest first, with its cost against the same pool's <Term id="mid">mid</Term> and against the <Term id="sharedMid">shared mid</Term>, and its network fee.
            Open a row to see the prices behind it, CoinGecko's value gap, the transaction on Solscan and, where available, CoinGecko's candle for that
            minute.
          </p>
          <ul>
            <li>
              A transaction's network fee (base plus priority) is counted once and split across its swap legs by their USD value, so the legs add up to the
              fee exactly.
            </li>
            <li>
              The CoinGecko value gap, shown in a row's details, compares the USD values CoinGecko reports for what was sent and what was received. When most
              of a pool's trades show a gap, the pool is badged "priced per side". It is not a cost, and no ranking uses it.
            </li>
          </ul>
        </Section>

        <Section id={SECTION.wallets} title="Wallets">
          <p>
            Wallets follows two public demo wallets over their own collection windows: what their swaps cost each hour, and how many of their transactions
            failed. One swaps across many venues; the other sends far more transactions, most of which land without a swap. We describe on-chain activity
            only, not who runs them.
          </p>
          <ul>
            <li>The hourly total is each swap's cost against the mid plus its network fee, then the median.</li>
            <li>
              A failed attempt is a transaction the wallet signed that failed on chain. It still pays base and priority fees. The failure rate is failed
              attempts over failed attempts plus successful swaps.
            </li>
          </ul>
        </Section>

        <Section id={SECTION.confidence} title="Data confidence (A to D)">
          <p>
            Used on Tokens and Venues. It rates how much evidence is behind a number, not the token or venue itself. A measured swap has a shared-reference
            cost and is outside a single-fill minute; coverage is measured swaps over all swaps in the window. Venues are the token's pools with{' '}
            {MIN_TRADES}+ measured swaps. A token is graded on all its swaps, a venue on its pool's swaps across both sides and all sizes.{' '}
            {GRADE_PER_SIDE}: in such a pool a minute's high and low can both come from trades in one direction, so the mid's bias is unknown.
          </p>
          <ul className="grades">
            {GRADES.map((g) => (
              <li key={g} id={gradeId(g)} className={gradeId(g) === at ? 'target' : undefined}>
                <span className={gradeClass(g)}>{g}</span>
                {GRADE_RULE[g]}
              </li>
            ))}
          </ul>
        </Section>

        <Section id={SECTION.sources} title="Data and sources">
          <p>
            Prices and trades: <a href="https://www.coingecko.com/en/api">CoinGecko API</a>; on-chain pool data via{' '}
            <a href="https://www.geckoterminal.com">GeckoTerminal</a>. Transactions and fees: Solana RPC. Metrics computed by SlotLens.
          </p>
          <p>
            The dashboard is a snapshot: one full UTC day (00:00 to 00:00) of swaps, processed end to end and saved, not a live feed. Full transactions are fetched from Solana RPC for each token's main pool; the
            other comparison pools get a price cost but no network fee unless a swap also touched the main pool. When CoinGecko reports one swap under
            several trade ids, it is counted once.
          </p>
          <div id={SECTION.selection} className={at === SECTION.selection ? 'subsection target' : 'subsection'}>
          <h3>Which tokens and pools we measure</h3>
          <p>
            Tokens come in two classes, long-tail crypto and tokenized stocks. For each class we take up to 10 pools against SOL or USDC, one per
            token, ranked by 24-hour volume when the snapshot is collected. A pool qualifies only inside these bands:
          </p>
          <ul>
            <li>Liquidity: $50k to $5M (tokenized stocks: $10k to $5M).</li>
            <li>Daily volume: $100k to $5M (tokenized stocks: $10k to $5M).</li>
            <li>Fully diluted value: at most $500M (no cap for tokenized stocks, where it reflects only the tokenized supply).</li>
            <li>Age: at least 3 days.</li>
            <li>A good GeckoTerminal score (not required for tokenized stocks, whose new issuers often lack one).</li>
          </ul>
          <p>
            The volume cap leaves the very busiest pools out, so these are not the most-traded long-tail tokens. Each measured token is checked to be
            outside CoinGecko's top 100 by market cap. We stop at the floors on purpose: in very thin or brand-new pools one trade can move the price
            a long way within a minute, so the <Term id="mid">mid</Term> stops being a fair reference. Going further down the tail would give more
            numbers, but less trustworthy ones.
          </p>
          </div>
        </Section>
        <Section id={SECTION.glossary} title="Glossary">
          <dl className="glossary">
            {(Object.keys(GLOSSARY) as TermId[]).map((id) => (
              <div key={id}>
                <dt id={termId(id)} className={termId(id) === at ? 'target' : undefined}>{GLOSSARY[id][0]}</dt>
                <dd className={termId(id) === at ? 'target' : undefined}>{GLOSSARY[id][1]}</dd>
              </div>
            ))}
          </dl>
        </Section>
      </article>
      </div>
    </>
  )
}

// useCurrentSection follows the reader: the last section whose top has passed
// under the sticky header. Before any scroll it is the linked one (?at=).
function useCurrentSection(at: string | null) {
  const [current, setCurrent] = useState<string | null>(at)
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const line = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + 48
      let found: string | null = null
      for (const [id] of CONTENTS) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= line) found = id
      }
      // At the very bottom the last short sections can never reach the line.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) found = CONTENTS[CONTENTS.length - 1][0]
      setCurrent(found ?? CONTENTS[0][0])
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    onScroll()
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])
  return current
}
