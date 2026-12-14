import { cloneElement, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { ConfidenceGrade, Num, TokenMetadata } from './api'
import { bps, flag, int, MISSING, num, short } from './format'
import { Icon } from './icons'

// Tip is the one hover, focus or tap explanation used across the dashboard:
// info icons, badges, grades, dashes, pool links and the reference-price
// formula. It opens at once (no browser title delay), always has the same look
// (a mint uppercase title over body text) and is drawn in a fixed layer on top
// of the page, so a scrolling table or a card edge never clips it. The text is
// also in the page for screen readers, linked to the trigger with
// aria-describedby.
//
// Every way in has a way out: a mouse opens it on hover, the keyboard on focus
// (Escape closes it), and a touch screen, which has no hover, on tap; a second
// tap, a tap outside, Escape or a scroll closes it. A trigger that does
// something itself on click (a link, a copy button) keeps that action.
export function Tip(props: { title?: ReactNode; body?: ReactNode; children: ReactNode; className?: string; focusable?: boolean; wide?: boolean }) {
  const id = useId()
  const anchor = useRef<HTMLSpanElement>(null)
  const pop = useRef<HTMLSpanElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number; above?: boolean } | null>(null)
  const open = useCallback(() => {
    const r = anchor.current?.getBoundingClientRect()
    if (r) setPos({ top: r.bottom + TIP_GAP, left: r.left })
  }, [])
  const close = useCallback(() => setPos(null), [])
  // The latest press on the trigger: its pointer, to tell a tap from a mouse
  // click, and whether the tip was already open, so the tap that focuses a
  // trigger (which opens the tip on Android) doesn't close it again at once.
  const press = useRef<{ touch: boolean; wasOpen: boolean } | null>(null)
  const inside = useMemo(() => [anchor, pop], [])

  // Keep the box inside the window: flip above the trigger when there is no
  // room below, and slide it left when it would run off the right edge.
  useLayoutEffect(() => {
    if (!pos) return
    const r = anchor.current?.getBoundingClientRect()
    const box = pop.current?.getBoundingClientRect()
    if (!r || !box) return
    let { top, left } = pos
    if (top + box.height > window.innerHeight - TIP_GAP) {
      top = Math.max(TIP_GAP, r.top - box.height - TIP_GAP)
    }
    left = Math.max(TIP_GAP, Math.min(left, window.innerWidth - box.width - TIP_GAP))
    if (top !== pos.top || left !== pos.left) setPos({ top, left, above: top < r.top })
  }, [pos])

  // A fixed box would drift away from its trigger on scroll, so close it.
  useEffect(() => {
    if (!pos) return
    const onScroll = (event: Event) => { if (!pop.current?.contains(event.target as Node)) close() }
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', close)
    }
  }, [pos, close])
  useDismiss(pos !== null, close, inside)

  // A click or tap on a trigger with no action of its own (an ⓘ, a dash, a
  // badge) opens the tip; a second tap closes it. A mouse click never closes
  // it, because hover already opened it. Links and buttons that act on click
  // (they navigate, or call preventDefault like CopyButton) keep their action.
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || (event.target as Element).closest('a[href]')) return
    // Don't also open a row, sort a column or toggle a <summary> around it.
    event.stopPropagation()
    event.preventDefault()
    const tap = press.current
    press.current = null
    if (tap?.touch && tap.wasOpen) close()
    else open()
  }
  // Associate the description with the actual tab stop, including links
  // and buttons inside an otherwise non-focusable anchor.
  const child = props.children
  const trigger = !props.focusable && isValidElement<{ 'aria-describedby'?: string }>(child) && typeof child.type === 'string'
    ? cloneElement(child, { 'aria-describedby': id })
    : child
  const content = (
    <>
      {props.title && <span className="tip-title">{props.title}</span>}
      {props.body && <span className="tip-body">{props.body}</span>}
    </>
  )
  return (
    <span ref={anchor} className={props.className ? `tip-anchor ${props.className}` : 'tip-anchor'} aria-describedby={props.focusable ? id : undefined}
      tabIndex={props.focusable ? 0 : undefined}
      onClick={onClick}
      onPointerDown={(event) => { press.current = { touch: event.pointerType !== 'mouse', wasOpen: pos !== null } }}
      onPointerEnter={(event) => { if (event.pointerType !== 'touch') open() }}
      onPointerLeave={(event) => { if (event.pointerType !== 'touch') close() }}
      // Let keyboard scrolling settle before positioning the fixed tip.
      onFocus={() => requestAnimationFrame(() => {
        if (anchor.current?.matches(':focus-within')) open()
      })}
      onBlur={close}>
      {trigger}
      <span id={id} hidden>{content}</span>
      {pos && createPortal(
        <span ref={pop} className={`tip-pop${props.wide ? ' wide' : ''}${pos.above ? ' above' : ''}`} style={{ top: pos.top, left: pos.left }} aria-hidden="true">
          {content}
        </span>,
        anchor.current?.closest('dialog') ?? document.body,
      )}
    </span>
  )
}

const TIP_GAP = 6

// A label followed by its ⓘ, with the last word kept on the icon's line, so a
// narrow column header wraps as "Data / confidence ⓘ" and never leaves the
// icon alone on a line.
export function InfoLabel({ text, title, children }: { text: string; title?: string; children: ReactNode }) {
  const cut = text.lastIndexOf(' ')
  return (
    <>
      {cut > 0 && text.slice(0, cut + 1)}
      <span className="nowrap">
        {text.slice(cut + 1)}
        <Info title={title ?? text}>{children}</Info>
      </span>
    </>
  )
}

// An ⓘ button that opens a Tip: for text that does not fit on the page, next
// to a heading, column or label.
export function Info({ title, children, label }: { title: string; children: ReactNode; label?: string }) {
  return (
    <Tip title={title} body={children} wide>
      <button type="button" className="info-btn" aria-label={label ?? `About ${title}`}>
        <Icon name="info" size={14} />
      </button>
    </Tip>
  )
}

// A segmented toggle: one choice out of a few, such as buy or sell, or a class
// filter. The pressed button is the current value.
export function Segmented<T extends string>(props: { label: string; value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="pills segmented" role="group" aria-label={props.label}>
      {props.options.map((o) => (
        <button key={o.value} type="button" className="pill" aria-pressed={props.value === o.value} onClick={() => props.onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

// A panel with an "API" toggle that reveals the public GET routes
// behind it.
// computed pairs "Computed by SlotLens" with the API button.
export function Panel(props: { title: ReactNode; note?: ReactNode; api?: string[]; children: ReactNode; id?: string; dashed?: boolean; computed?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <section className={props.dashed ? 'panel dashed' : 'panel'} aria-labelledby={props.id}>
      <div className="panel-head">
        <div className="panel-title">
          <h2 id={props.id}>{props.title}</h2>
          {props.note && <span className="note">{props.note}</span>}
        </div>
        {(props.computed || (props.api && props.api.length > 0)) && (
          <span className="panel-actions">
            {props.computed && <Computed />}
            {props.api && props.api.length > 0 && (
              <button type="button" className="api-toggle" aria-expanded={show} onClick={() => setShow(!show)}>
                <Icon name="code" />
                {show ? 'Hide API' : 'API'}
              </button>
            )}
          </span>
        )}
      </div>
      {show && props.api && (
        <div className="api-box">
          {props.api.map((u) => (
            <code key={u}>GET {u}</code>
          ))}
          <span className="muted small">Read-only JSON. Missing measurements are null, never 0.</span>
        </div>
      )}
      {props.children}
    </section>
  )
}

// feeNotFetched explains a missing network fee: the transactions were not read
// from Solana RPC because they are outside the token's main pool. One text for
// a single swap and for a whole venue.
export function feeNotFetched(of: 'swap' | 'venue') {
  const which = of === 'swap' ? "This swap is in another pool, so its network fee wasn't measured." : "This venue is another pool, so its network fees weren't measured."
  return (
    <>
      <span className="tip-para">
        To keep data costs manageable, we read full transactions only for each token's busiest pool traded against SOL or USDC. {which} Its price cost
        is still measured. A dash means unknown, not zero.
      </span>
      <span className="tip-para">Wider fee coverage is on our roadmap.</span>
    </>
  )
}

// feeMissing is the one reason shown for a missing network fee. The fee is
// null when the transaction wasn't fetched (feeNotFetched), or when it was
// fetched but the fee has no USD value (no SOL/USD price, or a swap worth 0).
// fetched says which: a swap's tx_found, or a venue's fetched_trades > 0.
export function feeMissing(of: 'swap' | 'venue', fetched: boolean) {
  return fetched ? HELP.feeNoUsd : feeNotFetched(of)
}

// Keep dropdowns clear of the sticky header and the on-screen keyboard.
// The menu is positioned relative to its field, even when the page scrolls.
export function useMenu<T extends HTMLElement>(expanded: boolean) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const menu = ref.current
    const field = menu?.parentElement
    if (!expanded || !menu || !field) return
    const viewport = window.visualViewport
    const place = () => {
      const rect = field.getBoundingClientRect()
      const top = viewport?.offsetTop ?? 0
      const sticky = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
      const above = rect.top - Math.max(sticky, top)
      const below = top + (viewport?.height ?? window.innerHeight) - rect.bottom
      menu.toggleAttribute('data-above', above > below)
      menu.style.setProperty('--menu-room', `${Math.max(above, below)}px`)
    }
    place()
    viewport?.addEventListener('resize', place)
    viewport?.addEventListener('scroll', place)
    window.addEventListener('scroll', place)
    return () => {
      viewport?.removeEventListener('resize', place)
      viewport?.removeEventListener('scroll', place)
      window.removeEventListener('scroll', place)
    }
  }, [expanded])
  return ref
}

// Dismiss a dropdown, popover or tip on Escape or a press outside it. inside
// lists the parts that count as inside (a tip's trigger and its box, which is
// drawn in another layer). Inside a Drawer, Escape closes only this, not the
// drawer around it.
export function useDismiss(active: boolean, onDismiss: () => void, inside?: RefObject<HTMLElement | null> | RefObject<HTMLElement | null>[]) {
  useEffect(() => {
    if (!active) return
    const parts = inside === undefined ? [] : Array.isArray(inside) ? inside : [inside]
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (parts.some((r) => r.current?.closest('dialog'))) e.preventDefault()
      onDismiss()
    }
    const onPress = (e: PointerEvent) => {
      const hit = parts.some((r) => r.current?.contains(e.target as Node))
      if (parts.length > 0 && !hit) onDismiss()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPress)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPress)
    }
  }, [active, onDismiss, inside])
}

// Drawer is a side panel over the page. Clicking the dimmed page around it or
// pressing Escape closes it, as well as its own close button.
export function Drawer({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  // Native modality keeps Tab inside and returns focus to the opening row.
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} className="drawer" aria-label={label} onCancel={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      {children}
    </dialog>
  )
}

// IssuerStatus shows a tokenized stock's issuer and whether its mint is on
// that issuer's own published list, with a tip that says what that means.
export function IssuerStatus({ issuer, status }: { issuer: string; status: string }) {
  const verified = status === 'verified'
  const body = verified ? (
    <>
      <span className="tip-para">This token's mint address appears on {issuer}'s own published list of its Solana tokens, which we read from the issuer and refresh periodically.</span>
      <span className="tip-para">Click to see how we check issuers.</span>
    </>
  ) : (
    <>
      <span className="tip-para">
        {status === 'unverified'
          ? `The mint's on-chain authority key matches one ${issuer} uses, but the mint is not on a list ${issuer} publishes. A key match is a hint, not proof: whoever creates a token can set it.`
          : `Issuer status: ${status}.`}
      </span>
      <span className="tip-para">Click to see how we check issuers.</span>
    </>
  )
  return (
    <span className="issuer">
      {issuer}
      <Tip title={verified ? 'Verified issuer' : 'Issuer not verified'} body={body} wide>
        <a className={verified ? 'issuer-status verified' : 'issuer-status'} href={methodologyHref(SECTION.issuers)}>
          {verified && <Icon name="verified" size={14} />}
          {status}
        </a>
      </Tip>
    </span>
  )
}

// PerSideBadge marks a pool CoinGecko prices per side (methodology §7), on
// every view that names the pool. flagged comes from the API's priced_per_side.
export function PerSideBadge({ flagged }: { flagged: boolean | number | null | undefined }) {
  return flag(flagged) ? <Badge tone="warn" tipTitle="Priced per side" tip={HELP.perSide}>priced per side</Badge> : null
}

// Sep is the middle-dot separator between two values on one line, with room
// on both sides so the values read apart.
export function Sep() {
  return <span className="dot-sep" aria-hidden="true"> · </span>
}

export function Missing({ why }: { why?: ReactNode }) {
  return (
    <Tip focusable title="Not measured" body={why ?? 'No value was measured here. A dash is never a zero.'}>
      <span className="missing">{MISSING}</span>
    </Tip>
  )
}

// signed colours a cost by its sign as shown: red when positive (worse than the
// reference), green when negative (better), neutral at 0.0. Use it for costs
// against a reference only, never for fees or counts.
export function Bps({ v, why, digits = 1, signed }: { v: Num | undefined; why?: ReactNode; digits?: number; signed?: boolean }) {
  const n = num(v)
  if (n === null) return <Missing why={why} />
  const shown = Number(n.toFixed(digits))
  const tone = !signed || shown === 0 ? '' : shown > 0 ? ' worse' : ' better'
  return <span className={`mono${tone}`}>{bps(v, digits)}</span>
}

export function Int({ v, why }: { v: Num | undefined; why?: ReactNode }) {
  return num(v) === null ? <Missing why={why} /> : <span className="mono">{int(v)}</span>
}

// A small label. With tip, hovering or focusing it explains it in a Tip whose
// title is tipTitle (or the badge's own text).
export function Badge({ tone, children, tip, tipTitle }: { tone?: 'ok' | 'warn' | 'info' | 'neutral'; children: ReactNode; tip?: ReactNode; tipTitle?: ReactNode }) {
  const badge = (
    <span className={`badge ${tone ?? 'neutral'}`}>
      {children}
    </span>
  )
  return tip ? <Tip focusable title={tipTitle ?? children} body={tip}>{badge}</Tip> : badge
}

export function Status({ loading, error, empty, errorLabel = 'Could not load' }: {
  loading: boolean; error: string | null; empty?: boolean; errorLabel?: string
}) {
  if (error) return (
    <div className="status error" role="alert">
      <Icon name="info" />
      <span><strong>{errorLabel}:</strong> {error}</span>
    </div>
  )
  if (loading) return (
    <div className="status loading" role="status">
      <span>Loading…</span>
      <span className="skeleton" aria-hidden="true" />
      <span className="skeleton" aria-hidden="true" />
      <span className="skeleton" aria-hidden="true" />
    </div>
  )
  if (empty) return (
    <div className="status empty" role="status">
      <Icon name="chart" />
      No rows in this window.
    </div>
  )
  return null
}

// Keep a metric's footprint while it loads. The panel below reports errors.
export function Metric({ loading, children }: { loading: boolean; children: ReactNode }) {
  if (!loading) return children ?? <Missing />
  return <span className="skeleton"><span className="visually-hidden">Loading…</span></span>
}

// "Computed by SlotLens", with one shared Tip on where the data comes from
// and what SlotLens computes. Defined once for every panel.
export function Computed() {
  return (
    <Tip title="Computed by SlotLens" body={COMPUTED_HOW} wide>
      <span className="computed" tabIndex={0}>
        <Icon name="verified" size={14} />
        Computed by SlotLens
      </span>
    </Tip>
  )
}

const COMPUTED_HOW =
  "Swaps and minute prices come from CoinGecko's API. We enrich them with Solana RPC data, reading each swap's transaction for its network fee, failed attempts and wallet. SlotLens then computes every cost, comparison and grade shown here."

type SolscanKind = 'account' | 'tx' | 'token'

const SOLSCAN_TITLE: Record<SolscanKind, string> = { account: 'Account on Solscan', tx: 'Transaction on Solscan', token: 'Token on Solscan' }

// SolscanLink is the Solscan icon button for an address or signature.
export function SolscanLink({ value, kind, body }: { value: string; kind: SolscanKind; body?: ReactNode }) {
  return (
    <Tip title={SOLSCAN_TITLE[kind]} body={body ?? <code>{value}</code>}>
      <a className="pool-link solscan" href={`https://solscan.io/${kind}/${encodeURIComponent(value)}`} target="_blank" rel="noreferrer noopener"
        aria-label={`${shortAddr(value)}: ${SOLSCAN_TITLE[kind]}`} onClick={(event) => event.stopPropagation()}>
        <Icon name="receipt" />
      </a>
    </Tip>
  )
}

// CopyButton copies value to the clipboard and says so for a moment.
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [status, setStatus] = useState('')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return (
    <>
      <Tip body={label}>
        <button type="button" className="icon-btn" aria-label={label}
          onClick={async (event) => {
            // Copy only: don't also select a row or toggle a <summary> around it.
            event.preventDefault()
            event.stopPropagation()
            try {
              await navigator.clipboard.writeText(value)
              setStatus('Copied')
            } catch {
              setStatus('Copy failed')
            }
            window.clearTimeout(timer.current)
            timer.current = window.setTimeout(() => setStatus(''), 1500)
          }}>
          <Icon name="copy" size={13} />
        </button>
      </Tip>
      {status && <span className="copy-status" aria-hidden="true">{status}</span>}
      <span className="visually-hidden" aria-live="polite">{status}</span>
    </>
  )
}

// Addr shows a shortened address or signature (full value in its tip), a copy
// button and, unless solscan is false, a Solscan icon button.
export function Addr({ value, kind, solscan = true }: { value: string; kind: 'account' | 'tx'; solscan?: boolean }) {
  if (!value) return <Missing />
  return (
    <span className="addr">
      <Tip focusable title={kind === 'tx' ? 'Signature' : 'Address'} body={<code>{value}</code>}>
        <span className="mono">{shortAddr(value)}</span>
      </Tip>
      <CopyButton value={value} label={kind === 'tx' ? 'Copy signature' : 'Copy address'} />
      {solscan && <SolscanLink value={value} kind={kind} />}
    </span>
  )
}

// Token images come from CoinGecko over HTTPS or from our own cache of
// on-chain images (/api/v1/mints/{mint}/image). Anything else is ignored.
function isTokenImage(url: string) {
  return url.startsWith('https://') || url.startsWith('/api/v1/mints/')
}

type TokenProps = {
  token: Pick<TokenMetadata, 'mint'> & Partial<TokenMetadata>
  showAddress?: boolean
  copy?: boolean
  href?: string
  inPicker?: boolean
}

export function Token({ token, showAddress, copy = true, href, inPicker }: TokenProps) {
  const { mint, symbol, image_url } = token
  const [failedImage, setFailedImage] = useState<string | null>(null)

  if (!mint) return <Missing />
  const address = short(mint)
  const label = <>{symbol || address}{showAddress && symbol && <span className="muted mono"> {address}</span>}</>
  const body = (
    <>
      {image_url && isTokenImage(image_url) && image_url !== failedImage ? (
        <img className="token-image" src={image_url} width={20} height={20} alt="" loading="lazy"
          referrerPolicy="no-referrer" onError={() => setFailedImage(image_url)} />
      ) : (
        <span className="token-image placeholder" aria-hidden="true"><Icon name="token" size={16} /></span>
      )}
      <span>{label}</span>
    </>
  )

  return (
    <span className="token">
      <Tip title={symbol ? `${symbol} mint` : 'Mint'} body={<code>{mint}</code>}>
        {href ? <a className="token-label" href={href}>{body}</a> : <span className="token-label" tabIndex={inPicker ? undefined : 0}>{body}</span>}
      </Tip>
      {copy && <CopyButton value={mint} label="Copy mint address" />}
    </span>
  )
}

function shortAddr(value: string) {
  return value.length > 10 ? `${value.slice(0, 4)}…${value.slice(-4)}` : value
}

// A pool's two outside links as icon buttons: its account (and recent
// transactions) on Solscan, and its chart on GeckoTerminal. Both are built
// from the pool address the API returned.
// VenueName is a venue's DEX name with a button that copies its pool address,
// the same way Token offers the mint address.
export function VenueName({ dex, pool }: { dex: string; pool: string }) {
  return (
    <span className="venue-name-row">
      <span className="venue-name">{dex}</span>
      {pool && <CopyButton value={pool} label="Copy pool address" />}
    </span>
  )
}

export function PoolLinks({ pool }: { pool: string }) {
  if (!pool) return <Missing why="No pool address" />
  const stop = (event: MouseEvent) => event.stopPropagation()
  return (
    <span className="pool-links" onClick={stop}>
      <SolscanLink value={pool} kind="account" body={<>Pool account and recent transactions<br /><code>{pool}</code></>} />
      <Tip title="GeckoTerminal" body="This pool's chart on GeckoTerminal">
        <a className="pool-link" href={`https://www.geckoterminal.com/solana/pools/${encodeURIComponent(pool)}`} target="_blank" rel="noreferrer noopener"
          aria-label="Pool chart on GeckoTerminal">
          <Icon name="chart" />
        </a>
      </Tip>
    </span>
  )
}

// "How reference price is calculated": the formula in a Tip.
export function RefTip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Tip title={title} body={children} wide>
      <button type="button" className="ref-tip">
        <Icon name="info" size={15} />
        How reference price is calculated
      </button>
    </Tip>
  )
}

// The eyebrow, pitch, title and links at the top of a page.
// methodology is the id of the page's section on Methodology (see SECTION).
export function Intro(props: { eyebrow: string; pitch?: ReactNode; title: ReactNode; children?: ReactNode; tip?: ReactNode; methodology?: string }) {
  return (
    <div className="intro">
      <div className="eyebrow">{props.eyebrow}</div>
      <h1>{props.title}</h1>
      {props.pitch && <p className="pitch">{props.pitch}</p>}
      {props.children}
      {(props.methodology || props.tip) && (
        <div className="intro-links">
          {props.methodology && (
            <a className="arrow-link" href={methodologyHref(props.methodology)}>
              Methodology <Icon name="arrow" />
            </a>
          )}
          {props.tip}
        </div>
      )}
    </div>
  )
}

// The CoinGecko logo credit links to the API at the top of every page.
export function CoinGeckoCredit() {
  return (
    <a className="cg-credit" href="https://www.coingecko.com/en/api?utm_source=slotlens&utm_medium=referral" target="_blank" rel="noreferrer noopener">
      <span>Data powered by</span>
      <img className="cg-dark" src="/coingecko-lockup.svg" alt="CoinGecko" width={128} height={28} />
      <img className="cg-light" src="/coingecko-lockup-light.svg" alt="CoinGecko" width={128} height={28} />
    </a>
  )
}

// The small credit under each table or chart built on CoinGecko data, as
// CoinGecko's attribution guide asks (close to the data). Our trades and
// candles come from the API's /onchain endpoints.
export function ApiAttribution() {
  return (
    <p className="muted small">
      Powered by <a href="https://www.coingecko.com/en/api?utm_source=slotlens&utm_medium=referral" target="_blank" rel="noreferrer noopener">CoinGecko API</a>
    </p>
  )
}

// Public contact, shown in the footer.
export const CONTACT = { x: 'https://x.com/slotlens', email: 'hello@slotlens.io' }

export function ContactLinks() {
  return (
    <>
      <a href={CONTACT.x} target="_blank" rel="noreferrer noopener">X</a>
      <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
    </>
  )
}

export const CONFIDENCE_LABEL = 'Confidence in the data, not a rating of the token or venue'

// Explanations shown in info tips on more than one page, defined once.
const FEE_PARTS =
  'A Solana fee is a small fixed base fee (5,000 lamports per signature) plus an optional priority fee the sender pays to get processed faster, which is usually most of the total.'

export const HELP = {
  costVsMid:
    "How far the swap's price was from the same pool's CoinGecko minute mid, (high + low) / 2, in basis points. Positive means worse than the reference. Fees are not included.",
  vsBest:
    'Cost against the best mid among the other comparable pools (quoted in SOL or a USD stablecoin) with a candle in the same minute. N, the number of those pools, changes by minute.',
  sharedMid:
    'Cost against one shared price per token and minute: the median of the minute mids of every comparable pool that priced the token, traded pool included. Needs 2+ pools.',
  fee: "The transaction's network fee (base plus priority), split across its swap legs by notional, in basis points of the swap's value. " + FEE_PARTS,
  perSide:
    "CoinGecko gives this pool one price for buys and another for sells, often because the pool's fee is built into the price. Its measured cost can look higher or lower than at other pools for that reason alone.",
  allPoolsPerSide:
    'Costs are grey because CoinGecko prices buys and sells separately in every pool for this token. That pricing alone can shift the measured cost.',
  feeNoUsd: "The transaction was read, but its fee has no USD value: no SOL/USD price for that minute, or a swap worth $0. A dash means unknown, not zero.",
  feeScope:
    "We fetch the full transaction from Solana RPC for each token's main pool, and for the other pools only when a swap also touched the main pool. Those other pools still get a price cost, but their network fee is unknown, so it is shown as a dash rather than counted as zero.",
  vsClose:
    "Gap against the pool's closing price for that minute (the candle's close, set by its last trade), instead of the middle of its high-low range. A single trade sets it, so it moves more and is noisier than the mid. Shown for reference.",
  feePayer:
    "On Solana, the wallet that pays a transaction's network fee isn't always the one trading. 'Yes' means the trader paid the fee themselves. 'No' means another account paid it, such as an app or relayer covering fees for its users, so the trader may not have paid this fee.",
  outsideRange:
    "Each minute, the pool's price moves between a high and a low, shown in its minute candle. 'Yes' means this swap's price fell outside that range for its minute, which can happen with a large trade or a sudden price jump. 'No' means it traded within the minute's normal range.",
  cgValueGap:
    "The difference between the dollar value CoinGecko gives for what the trader sent and what they received. Usually 0. Pools where most trades show a difference get a 'priced per side' badge, because CoinGecko values their buys and sells differently. This isn't a cost, and no ranking uses it.",
}

// "Data confidence" with its info tip, for a column header.
export function ConfidenceLabel() {
  return (
    <InfoLabel text="Data confidence">
      {CONFIDENCE_LABEL}. A to D from the number of measured swaps, venues and coverage. Hover a grade for its rule, click it for the details.
    </InfoLabel>
  )
}

export const GRADES: ConfidenceGrade[] = ['A', 'B', 'C', 'D']

export const GRADE_RULE: Record<ConfidenceGrade, string> = {
  A: '1,000+ measured swaps, 3+ venues with 30+ each, 85%+ coverage',
  B: '300+ measured swaps, 2+ venues with 30+ each, 70%+ coverage',
  C: '30+ measured swaps, 2+ venues with 30+ each',
  D: 'Below the ranking threshold',
}

// Pools priced per side are left out of the evidence (methodology §6 item 1):
// the bias of their mid is unknown. Shown with every grade rule.
export const GRADE_PER_SIDE = "Swaps in a pool priced per side don't count as measured, and that pool doesn't count as a venue"

// A link to one part of the Methodology page. The router owns the URL hash,
// so the element id travels as ?at= and the page scrolls to it.
export function methodologyHref(at?: string) {
  return at ? `#/methodology?at=${encodeURIComponent(at)}` : '#/methodology'
}

// The Methodology page has one section per dashboard tab, plus the shared
// basics, data confidence and sources. These are their ids; each tab's
// "Methodology" link and every grade badge points at one of them.
export const SECTION = {
  basics: 'basics',
  tokens: 'tokens',
  venues: 'venues',
  trades: 'trades',
  wallets: 'wallets',
  confidence: 'data-confidence',
  sources: 'sources',
  issuers: 'issuers',
  selection: 'pool-selection',
  glossary: 'glossary',
} as const

// Plain-language definitions of the dashboard's technical terms, listed in
// the Methodology glossary. Link a word to its definition with <Term>.
export const GLOSSARY = {
  reference: ['Reference price', 'The price we compare a swap with. By default it is the mid of the same pool in the same minute, from CoinGecko.'],
  candle: ['Minute candle', "A summary of one pool's trades in one minute: the open, high, low and close price. CoinGecko publishes one per pool and minute."],
  mid: ['Mid (minute mid)', "The middle of a minute candle's range, (high + low) / 2. A simple fair-price estimate for that pool and minute."],
  bestMid: ['Best mid', "Among the token's other comparable pools that traded in the same minute, the mid that would have been best for the trader: the lowest for a buy, the highest for a sell."],
  sharedMid: ['Shared mid', 'One price per token and minute: the median of the mids of every comparable pool that priced the token that minute. Venues are ranked against it so they share one yardstick.'],
  bps: ['Basis point (bps)', 'One hundredth of a percent: 1 bps = 0.01%, so 100 bps = 1%. A cost of +10 bps on a $1,000 swap is about $1.'],
  leg: ['Swap leg', 'One token-for-token trade in one pool, as CoinGecko reports it. Most transactions are a single leg. An aggregator such as Jupiter may split one order across pools or route it through a middle token, which gives one transaction several legs.'],
  venue: ['Venue (pool)', 'A liquidity pool on a decentralized exchange (DEX) such as Raydium, Orca or Meteora, where a token trades against SOL or a stablecoin.'],
  median: ['Median', 'The middle value once all values are sorted: half are below, half above. Unlike an average, a few extreme swaps barely move it.'],
  singleFill: ['Single-fill minute', "A minute in which a pool traded only once. The candle is then that swap itself, so its cost against the mid is close to zero by construction, and we leave it out of medians."],
  fee: ['Network fee', "What a Solana transaction pays to be processed: a fixed base fee plus an optional priority fee the sender adds to get included faster."],
} as const

export type TermId = keyof typeof GLOSSARY

export function termId(id: TermId) {
  return `term-${id}`
}

// A technical word in running text, linked to its glossary definition.
export function Term({ id, children }: { id: TermId; children: ReactNode }) {
  return (
    <a className="term" href={methodologyHref(termId(id))}>
      {children}
    </a>
  )
}

// Venue ranking thresholds: a venue needs
// MIN_TRADES+ swaps with a shared reference, and a size needs MIN_VENUES+ such
// venues. Shown on Venues and explained on Methodology.
export const MIN_TRADES = 30
export const MIN_VENUES = 2

// The id of a grade's line on the Methodology page.
export function gradeId(grade: ConfidenceGrade) {
  return `grade-${grade.toLowerCase()}`
}


// Grade A gets the mint highlight from the design and D a red one; B and C
// share one neutral style. The grade rates the evidence, not the token or venue.
export function gradeClass(grade: ConfidenceGrade) {
  return grade === 'A' ? 'badge grade high' : grade === 'D' ? 'badge grade low' : 'badge grade'
}

export function Grade({ grade }: { grade: ConfidenceGrade | null | undefined }) {
  if (!grade) return <Missing why="No confidence grade for this row" />
  return (
    <Tip title={`Data confidence ${grade}`} body={<>{GRADE_RULE[grade]}. {GRADE_PER_SIDE}. {CONFIDENCE_LABEL}. Click for how it is graded.</>}>
      <a className={gradeClass(grade)} href={methodologyHref(gradeId(grade))}>
        {grade}
      </a>
    </Tip>
  )
}

// The headline number of a page: one live median from /api/v1/summary with the
// swap count and window behind it, so it moves with the data.
export function Hero(props: { label: string; value: Num | undefined; swaps: Num | undefined; window: string; loading: boolean; error: string | null; why: string }) {
  return (
    <section className="hero" aria-label={props.label}>
      <div className="hero-main">
        <div className="hero-label">{props.label}</div>
        {props.error || props.loading ? (
          <Status error={props.error} loading={props.loading} />
        ) : (
          <div className="hero-line">
            <span className="hero-value"><Bps v={props.value} why={props.why} /></span>
            <span className="hero-sub">
              over {int(props.swaps)} swaps · {props.window}
            </span>
          </div>
        )}
      </div>
      <Computed />
    </section>
  )
}
