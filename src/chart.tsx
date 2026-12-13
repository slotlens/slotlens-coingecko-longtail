import { useLayoutEffect, useRef, useState } from 'react'
import { MISSING } from './format'

// One-series bar chart over hourly buckets. Null bars are drawn as gaps with
// a dashed baseline tick so "missing" never reads as zero. Hover, touch or
// use the arrow keys to inspect one hour at a time.
export interface Point {
  x: string
  y: number | null
}

export function BarChart(props: { points: Point[]; label: string; format: (v: number) => string; signed?: boolean; height?: number; alert?: boolean }) {
  const [hover, setHover] = useState<number | null>(null)
  const h = props.height ?? 160
  // Lay out the bars in CSS pixels so axis labels keep their type size on phones.
  const svg = useRef<SVGSVGElement>(null)
  const [w, setWidth] = useState(1100)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(svg.current!)
    return () => observer.disconnect()
  }, [])
  const pad = { l: 68, r: 8, t: 10, b: 22 }
  const ys = props.points.map((p) => p.y).filter((y): y is number => y !== null)
  const max = Math.max(0, ...ys)
  const min = props.signed ? Math.min(0, ...ys) : 0
  const span = max - min || 1
  const y = (v: number) => pad.t + ((max - v) / span) * (h - pad.t - pad.b)
  const n = Math.max(1, props.points.length)
  // Never negative, even while the chart is still 0px wide.
  const bw = Math.max(0, w - pad.l - pad.r) / n
  const zero = y(0)
  // A small negative minimum can sit almost on top of the zero line.
  const ticks = [...new Set([max, min, 0])]
  const labelZero = ticks.every((t) => t === 0 || Math.abs(y(t) - zero) >= pad.b)
  const hp = hover === null ? null : props.points[hover]
  return (
    <figure className={props.alert ? 'chart alert' : 'chart'}>
      <figcaption>{props.label}</figcaption>
      <div className="chart-box">
        <svg ref={svg} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={props.label}
          tabIndex={0} aria-keyshortcuts="ArrowLeft ArrowRight"
          onFocus={(event) => { if (event.target.matches(':focus-visible')) setHover(0) }}
          onBlur={() => setHover(null)}
          onMouseLeave={() => setHover(null)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setHover(null)
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault()
              const step = event.key === 'ArrowLeft' ? -1 : 1
              setHover(Math.max(0, Math.min(n - 1, (hover ?? 0) + step)))
            }
          }}>
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} className="grid" />
              {(t !== 0 || labelZero) && (
                <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="axis">
                  {props.format(t)}
                </text>
              )}
            </g>
          ))}
          {props.points.map((p, i) => {
            const x = pad.l + i * bw
            const inner = Math.max(1, bw - Math.min(2, bw / 4))
            const start = x + (bw - inner) / 2
            return (
              <g key={p.x} onPointerEnter={() => setHover(i)} onClick={() => setHover(i)}>
                <rect x={x} y={pad.t} width={bw} height={h - pad.t - pad.b} fill="transparent" />
                {p.y === null ? (
                  <line x1={start} x2={start + inner} y1={zero} y2={zero} className="null-tick" />
                ) : (
                  <rect
                    x={start}
                    y={Math.min(y(p.y), zero)}
                    width={inner}
                    height={Math.max(1, Math.abs(y(p.y) - zero))}
                    rx={Math.min(2, inner / 2)}
                    className={hover === i ? 'bar hover' : 'bar'}
                  />
                )}
              </g>
            )
          })}
          {props.points.length > 0 && (
            <>
              <text x={pad.l} y={h - 6} className="axis">
                {props.points[0].x.slice(5, 16)}
              </text>
              <text x={w - pad.r} y={h - 6} textAnchor="end" className="axis">
                {props.points[props.points.length - 1].x.slice(5, 16)}
              </text>
            </>
          )}
        </svg>
        {hp && (
          <div className="tip" role="status">
            {hp.x.slice(0, 16)} UTC · <b>{hp.y === null ? `${MISSING} not measured` : props.format(hp.y)}</b>
          </div>
        )}
      </div>
    </figure>
  )
}
