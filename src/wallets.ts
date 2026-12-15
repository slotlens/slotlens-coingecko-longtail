import { validSpan, windowLabel, type Span, type Window } from './api'

// Demo wallets. Their trades and failed attempts are
// collected over their own windows, not the dashboard window, so each wallet
// carries its own. applyWalletWindows replaces the windows below with the span
// stored for each wallet (GET /api/v1/window) before the app renders; the
// values here are the Dec 12 snapshot day, kept only as a fallback.
export interface DemoWallet {
  address: string
  role: string
  window: Window
}

const SNAPSHOT_DAY: Window = { from: 1797033600, to: 1797120000, label: windowLabel(1797033600, 1797120000) }

// The first wallet is the default on Wallets and the one Tokens summarizes.
export const DEMO_WALLETS: DemoWallet[] = [
  {
    address: 'm7VmSjdSN6isudY6PVRa7GuZbG8rPBpB2X2DGHR5awz',
    role: 'Multi-venue trader',
    window: { ...SNAPSHOT_DAY },
  },
  {
    address: '4GQeEya6ZTwvXre4Br6ZfDyfe2WQMkcDz2QbkJZazVqS',
    role: 'Higher-failure trader',
    window: { ...SNAPSHOT_DAY },
  },
]

export function applyWalletWindows(spans: Record<string, Span>): void {
  for (const w of DEMO_WALLETS) {
    const s = spans[w.address]
    if (validSpan(s)) w.window = { from: s.from, to: s.to, label: windowLabel(s.from, s.to) }
  }
}
