import { validSpan, windowLabel, type Span, type Window } from './api'

// Demo wallets. Their trades and failed attempts are
// collected over their own windows, not the dashboard window, so each wallet
// carries its own. applyWalletWindows replaces the windows below with the span
// stored for each wallet (GET /api/v1/window) before the app renders; the
// values here are the Dec 13 snapshot day, kept only as a fallback.
export interface DemoWallet {
  address: string
  role: string
  window: Window
}

const SNAPSHOT_DAY: Window = { from: 1797120000, to: 1797206400, label: windowLabel(1797120000, 1797206400) }

// The first wallet is the default on Wallets and the one Tokens summarizes.
export const DEMO_WALLETS: DemoWallet[] = [
  {
    address: '8aYuDgUbrn8giS2LPbYZp4YfcGbYhx9nNMqhfnrMc1Tu',
    role: 'Multi-venue trader',
    window: { ...SNAPSHOT_DAY },
  },
  {
    address: 'BACKsEEY2z3fMk33h7jtEDnVdE3gsqAnP8U1QQsYoTki',
    role: 'High-volume wallet',
    window: { ...SNAPSHOT_DAY },
  },
]

export function applyWalletWindows(spans: Record<string, Span>): void {
  for (const w of DEMO_WALLETS) {
    const s = spans[w.address]
    if (validSpan(s)) w.window = { from: s.from, to: s.to, label: windowLabel(s.from, s.to) }
  }
}
