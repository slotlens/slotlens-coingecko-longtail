import { useLayoutEffect, useRef } from 'react'
import { DASHBOARD } from './api'
import { CoinGeckoCredit, ContactLinks, Info } from './ui'

const WINDOW_NOTE =
  'SlotLens is independently funded. To keep full-depth RPC data affordable, we analyze selected trading days rather than a live feed. Each day is processed end to end, so the numbers are complete for that day.'
import { useHash } from './hooks'
import { Icon, LogoMark } from './icons'
import Methodology from './pages/Methodology'
import Tokens from './pages/Tokens'
import Trades from './pages/Trades'
import Venues from './pages/Venues'
import Wallets from './pages/Wallets'

// Two layers, Execution first: individual trades and wallets are what people
// explore first (Trades is the landing tab); Market rolls them up per token
// and venue. Methodology is the shared reference for both.
const NAV: { label?: string; items: { path: string; label: string }[] }[] = [
  { label: 'Execution', items: [{ path: '/trades', label: 'Trades' }, { path: '/wallets', label: 'Wallets' }] },
  { label: 'Market', items: [{ path: '/tokens', label: 'Tokens' }, { path: '/venues', label: 'Venues' }] },
  { items: [{ path: '/methodology', label: 'Methodology' }] },
]
const PATHS = NAV.flatMap((g) => g.items.map((i) => i.path))

export default function App() {
  const [hashPath, params] = useHash()
  // The landing tab (and any unknown path) is Trades.
  const path = PATHS.includes(hashPath) ? hashPath : '/trades'
  const header = useRef<HTMLElement>(null)
  const main = useRef<HTMLElement>(null)

  // The sticky header wraps at intermediate widths. Keep anchors and keyboard
  // focus clear of its actual height, including after the fonts load.
  useLayoutEffect(() => {
    const top = header.current!
    const root = document.documentElement
    const update = () => {
      const sticky = getComputedStyle(top).position === 'sticky' ? `${top.offsetHeight}px` : ''
      root.style.scrollPaddingTop = sticky
      // Other sticky elements (the Methodology contents) sit below the header.
      root.style.setProperty('--sticky-top', sticky || '0px')
    }
    const observer = new ResizeObserver(update)
    observer.observe(top)
    update()
    return () => {
      observer.disconnect()
      root.style.scrollPaddingTop = ''
      root.style.removeProperty('--sticky-top')
    }
  }, [])

  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [path])

  const page =
    path === '/tokens' ? (
      <Tokens />
    ) : path === '/venues' ? (
      <Venues params={params} />
    ) : path === '/wallets' ? (
      <Wallets params={params} />
    ) : path === '/methodology' ? (
      <Methodology params={params} />
    ) : (
      <Trades params={params} />
    )
  const trackPage = path === '/venues'
  return (
    <div className="app">
      <a className="skip-link" href="#main" onClick={(event) => {
        event.preventDefault()
        main.current?.focus()
        main.current?.scrollIntoView()
      }}>Skip to content</a>
      <header ref={header} className="top">
        <div className="credit-bar">
          <div className="credit-bar-inner">
            <CoinGeckoCredit />
          </div>
        </div>
        <div className="top-inner">
          <a className="brand" href="#/" aria-label="SlotLens home">
            <LogoMark />
            <span>
              <span className="slot">Slot</span>
              <span className="lens">Lens</span>
            </span>
          </a>
          <nav aria-label="Main">
            {NAV.map((g) => (
              <div key={g.items[0].path} className="nav-group" role={g.label ? 'group' : undefined} aria-label={g.label}>
                {g.label && <span className="nav-group-label" aria-hidden="true">{g.label}</span>}
                {g.items.map((n) => (
                  <a key={n.path} href={`#${n.path}`} aria-current={path === n.path ? 'page' : undefined}>
                    {n.label}
                  </a>
                ))}
              </div>
            ))}
          </nav>
          <div className="window">
            <Icon name="clock" size={15} />
            {path === '/wallets' ? 'Window per wallet, see below' : DASHBOARD.label}
            <Info title="Selected trading days">{WINDOW_NOTE}</Info>
          </div>
        </div>
      </header>
      <main ref={main} id="main" tabIndex={-1}>{page}</main>
      <footer className="site-footer">
        <div className="site-footer-inner">
          <span className="grow">
            {trackPage ? 'Past measured cost, not a quote or a routing recommendation. ' : ''}A gap against a CoinGecko price is a measured deviation, not
            proof of MEV, routing inefficiency or avoidable loss.
          </span>
          <span className="links">
            <span>
              Data powered by <a href="https://www.coingecko.com/en/api?utm_source=slotlens&utm_medium=referral" target="_blank" rel="noreferrer noopener">CoinGecko API</a>
            </span>
            <a href="#/methodology">Methodology</a>
            <ContactLinks />
          </span>
        </div>
      </footer>
    </div>
  )
}
