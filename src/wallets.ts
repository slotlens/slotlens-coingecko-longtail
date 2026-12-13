import { validSpan, windowLabel, type Span, type Window } from './api'

// Demo wallets. Their trades and failed attempts are
// collected over their own windows, not the dashboard window, so each wallet
// carries its own. applyWalletWindows replaces the windows below with the span
// stored for each wallet (GET /api/v1/window) before the app renders; the
// values here are the Dec 1–6 collection, kept only as a fallback.
export interface DemoWallet {
  address: string
  role: string
  window: Window
}

export const DEMO_WALLETS: DemoWallet[] = [
  {
    address: '9nXDunV8eNvYSVys7JSBkm2hz9Q79Q3EYeko19srVeMC',
    role: 'Busiest wallet',
    window: { from: 1796436180, to: 1796596860, label: 'Dec 5 02:03 to Dec 6 22:41 UTC' },
  },
  {
    address: '8oArkPfAWpEGkc96QsgYweM2x4i6qzHkpFgioGNr5r9B',
    role: 'Smaller wallet',
    window: { from: 1796157660, to: 1796596860, label: 'Dec 1 20:41 to Dec 6 22:41 UTC' },
  },
]

export function applyWalletWindows(spans: Record<string, Span>): void {
  for (const w of DEMO_WALLETS) {
    const s = spans[w.address]
    if (validSpan(s)) w.window = { from: s.from, to: s.to, label: windowLabel(s.from, s.to) }
  }
}
