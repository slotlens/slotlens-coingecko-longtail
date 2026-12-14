// Inline SVG icons and the SlotLens logo, so the dashboard loads no icon font.
// Every icon is decorative (aria-hidden); the control around it carries the label.

const PATHS = {
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  info: 'M12 11v5M12 8h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  code: 'M8 8l-4 4 4 4M16 8l4 4-4 4',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
  chart: 'M7 4v16M17 4v16M5 8h4v7H5zM15 6h4v9h-4zM12 3v18M10 10h4v5h-4z',
  verified: 'M8.5 12.5l2.5 2.5 5-5M12 3l2.4 1.8 3 .1.9 2.8 2.4 1.8-.9 2.9.9 2.8-2.4 1.8-.9 2.8-3 .1L12 21l-2.4-1.8-3-.1-.9-2.8L3.3 15l.9-2.9-.9-2.8 2.4-1.8.9-2.8 3-.1z',
  check: 'M5 12l4 4L19 6',
  chevronDown: 'M6 9l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  chevronLeft: 'M15 6l-6 6 6 6',
  chevronRight: 'M9 6l6 6-6 6',
  token: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4',
  moon: 'M20.9 13.35A9 9 0 1 1 10.65 3.1a7 7 0 0 0 10.25 10.25Z',
}

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  )
}

// The SlotLens mark: a lens over a slot histogram, the centre bar in brand mint.
export function LogoMark({ size = 28 }: { size?: number }) {
  const ink = 'var(--text)'
  const bars: [number, number, number][] = [[9, 13, 17], [12, 10.5, 19.5], [18, 10.5, 19.5], [21, 13, 17]]
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" focusable="false">
      <circle cx="15" cy="15" r="11" stroke={ink} strokeWidth="2.4" />
      <line x1="23.2" y1="23.2" x2="30" y2="30" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      {bars.map(([x, y1, y2]) => (
        <line key={x} x1={x} y1={y1} x2={x} y2={y2} stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
      ))}
      <line x1="15" y1="7.5" x2="15" y2="22.5" stroke="var(--accent-solid)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}
