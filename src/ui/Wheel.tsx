import { forwardRef, useImperativeHandle, useRef } from 'react'
import heartUrl from '../assets/hub_heart.svg'
import starUrl from '../assets/pointer_star.svg'
import type { Place, ThemeFamily } from '../core/types'
import { normalizeDeg, targetRotation, ticksCrossed } from '../core/wheel'

export interface WheelHandle {
  /** Spins to wedge `winner` and resolves when the wheel has stopped. */
  spin(winner: number): Promise<void>
}

interface Props {
  places: Place[]
  theme: ThemeFamily
  /** Called each time a wedge boundary passes the pointer. `slow` is true near the end of a spin. */
  onTick?: (slow: boolean) => void
}

// The wheel's paint comes from the theme: six wedge colours, a line colour, a rim and a hub.
const CANDY = ['var(--w1)', 'var(--w2)', 'var(--w3)', 'var(--w4)', 'var(--w5)', 'var(--w6)']
const INK = 'var(--wheel-ink)'
// Minimal has four quiet colours. They run round the rim of its dial.
const QUIET = ['var(--m1)', 'var(--m2)', 'var(--m3)', 'var(--m4)']

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Position of a point at `deg` clockwise from 12 o'clock, `r` from the centre. */
function polar(deg: number, r: number): [number, number] {
  const rad = (deg * Math.PI) / 180
  return [r * Math.sin(rad), -r * Math.cos(rad)]
}

/** A slice of a ring, from radius `inner` to `outer`, with a small gap either side. */
function bandPath(i: number, n: number, inner: number, outer: number, gapDeg: number): string {
  const a = 360 / n
  const from = i * a + gapDeg / 2
  const to = (i + 1) * a - gapDeg / 2
  const [x1, y1] = polar(from, outer)
  const [x2, y2] = polar(to, outer)
  const [x3, y3] = polar(to, inner)
  const [x4, y4] = polar(from, inner)
  const big = to - from > 180 ? 1 : 0
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${outer} ${outer} 0 ${big} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}L${x3.toFixed(2)} ${y3.toFixed(2)}A${inner} ${inner} 0 ${big} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}Z`
}

function wedgePath(i: number, n: number, r: number): string {
  const a = 360 / n
  const [x1, y1] = polar(i * a, r)
  const [x2, y2] = polar((i + 1) * a, r)
  return `M0 0L${x1.toFixed(2)} ${y1.toFixed(2)}A${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}Z`
}

/** Fits a name on its wedge: squeezes a little first, then shortens. */
function fitLabel(name: string, fontSize: number, room: number, glyph: number): { text: string; squeeze?: number } {
  const width = (s: string) => s.length * fontSize * glyph
  if (width(name) <= room) return { text: name }
  if (width(name) <= room * 1.22) return { text: name, squeeze: room }
  const max = Math.max(4, Math.floor((room * 1.22) / (fontSize * glyph)) - 1)
  return { text: name.slice(0, max).trimEnd() + '…', squeeze: room }
}

export const Wheel = forwardRef<WheelHandle, Props>(function Wheel({ places, theme, onTick }, ref) {
  const group = useRef<SVGGElement>(null)
  const pointer = useRef<SVGGElement>(null)
  const rotation = useRef(0)
  const tickRef = useRef(onTick)
  tickRef.current = onTick

  const n = places.length
  const setRotation = (deg: number) => {
    rotation.current = deg
    group.current?.setAttribute('transform', `rotate(${deg.toFixed(3)})`)
  }

  useImperativeHandle(ref, () => ({
    spin(winner: number) {
      return new Promise<void>((resolve) => {
        const reduce = reducedMotion()
        const zen = theme === 'zen'
        const turns = reduce ? 1 : zen ? 3 : 8
        const duration = reduce ? 900 : zen ? 8000 : 4200
        const settle = reduce || zen ? 0 : 520
        const from = normalizeDeg(rotation.current)
        const to = targetRotation(from, winner, n, turns)
        const ease = zen ? (t: number) => 1 - (1 - t) ** 3 : (t: number) => 1 - (1 - t) ** 4
        const start = performance.now()
        let last = from

        const frame = (now: number) => {
          const elapsed = now - start
          if (elapsed < duration) {
            const t = elapsed / duration
            const deg = from + (to - from) * ease(t)
            const crossed = ticksCrossed(last, deg, n)
            if (crossed > 0) {
              tickRef.current?.(t > 0.55)
              pointer.current?.animate(
                [{ transform: 'rotate(0deg)' }, { transform: `rotate(${zen ? -5 : -16}deg)` }, { transform: 'rotate(0deg)' }],
                { duration: zen ? 260 : 110, easing: 'ease-out' },
              )
            }
            last = deg
            setRotation(deg)
            requestAnimationFrame(frame)
          } else if (elapsed < duration + settle) {
            // A small wobble after the stop. It stays well inside the winning wedge.
            const u = (elapsed - duration) / settle
            setRotation(to + 2.2 * Math.exp(-4 * u) * Math.sin(u * Math.PI * 4))
            requestAnimationFrame(frame)
          } else {
            setRotation(normalizeDeg(to))
            resolve()
          }
        }
        requestAnimationFrame(frame)
      })
    },
  }))

  const a = n > 0 ? 360 / n : 360
  // Names shrink as the wedges get thinner, and are left off once they would be too small to read.
  const baseFont = theme === 'zen' ? (n <= 6 ? 8.6 : n <= 8 ? 7.8 : n <= 10 ? 7 : 6.4) : n <= 6 ? 9.6 : n <= 8 ? 8.6 : n <= 10 ? 7.6 : 6.9
  const fontSize = Math.min(baseFont, (theme === 'zen' ? 232 : 262) / Math.max(n, 1))
  const showLabels = fontSize >= 2.2
  const wedgeStroke = n <= 16 ? 1.8 : Math.max(0.25, (1.8 * 16) / n)
  const dots = Math.min(Math.max(n, 6) * 2, 48)

  return (
    <svg className="wheel" viewBox="-110 -122 220 236" role="img" aria-label={`Wheel with ${n} places`}>
      {theme === 'anime' ? (
        <>
          <circle cx="0" cy="6" r="99" style={{ fill: 'var(--wheel-base)' }} />
          <g ref={group} transform={`rotate(${rotation.current})`}>
            {n <= 1 ? (
              <circle r="96" style={{ fill: CANDY[0] }} />
            ) : (
              places.map((p, i) => {
                let fill = CANDY[i % CANDY.length]
                if (i === n - 1 && fill === CANDY[0]) fill = CANDY[3]
                return <path key={p.id} d={wedgePath(i, n, 96)} style={{ fill, stroke: INK }} strokeWidth={wedgeStroke} strokeLinejoin="round" />
              })
            )}
            {showLabels && places.map((p, i) => {
              const label = fitLabel(p.name, fontSize, 62, 0.56)
              return (
                <text
                  key={p.id}
                  className="wheel-label"
                  transform={`rotate(${(i + 0.5) * a - 90})`}
                  x="89"
                  y="0"
                  textAnchor="end"
                  dominantBaseline="central"
                  fontSize={fontSize}
                  textLength={label.squeeze}
                  lengthAdjust={label.squeeze ? 'spacingAndGlyphs' : undefined}
                >
                  {label.text}
                </text>
              )
            })}
            <circle r="96" fill="none" style={{ stroke: 'var(--wheel-base)' }} strokeWidth="5.5" />
            <circle r="96" fill="none" style={{ stroke: 'var(--wheel-rim)' }} strokeWidth="1.6" />
            {Array.from({ length: dots }, (_, i) => {
              const [x, y] = polar((i * 360) / dots, 96)
              return <circle key={i} cx={x} cy={y} r="1.9" style={{ fill: i % 2 ? 'var(--wheel-dot)' : 'var(--wheel-rim)', stroke: 'var(--wheel-base)' }} strokeWidth="0.7" />
            })}
          </g>
          <circle r="17" style={{ fill: 'var(--wheel-hub)', stroke: 'var(--wheel-base)' }} strokeWidth="3.2" />
          <image href={heartUrl} x="-12" y="-10.4" width="24" height="22.4" />
          <g ref={pointer} className="wheel-pointer">
            <image href={starUrl} x="-17" y="-121" width="34" height="38.5" />
          </g>
        </>
      ) : (
        <>
          <circle r="99.5" style={{ fill: 'var(--card)', stroke: 'var(--line)' }} strokeWidth="0.6" />
          <g ref={group} transform={`rotate(${rotation.current})`}>
            {places.map((p, i) => {
              let fill = QUIET[i % QUIET.length]
              if (i === n - 1 && n > 1 && fill === QUIET[0]) fill = QUIET[2]
              return (
                <g key={p.id}>
                  {n > 1 && <path d={wedgePath(i, n, 84)} style={{ fill }} fillOpacity="0.1" />}
                  <path d={n === 1 ? bandPath(0, 2, 86, 96, 0) + bandPath(1, 2, 86, 96, 0) : bandPath(i, n, 86, 96, Math.min(2.4, 150 / n))} style={{ fill }} />
                </g>
              )
            })}
            {n > 1 &&
              places.map((p, i) => {
                const [x1, y1] = polar(i * a, 13)
                const [x2, y2] = polar(i * a, 84)
                return <line key={p.id} x1={x1} y1={y1} x2={x2} y2={y2} style={{ stroke: 'var(--ink)' }} strokeOpacity="0.16" strokeWidth={n <= 40 ? 0.45 : 0.22} />
              })}
            {showLabels && places.map((p, i) => {
              const label = fitLabel(p.name, fontSize, 58, 0.5)
              return (
                <text
                  key={p.id}
                  className="wheel-label"
                  transform={`rotate(${(i + 0.5) * a - 90})`}
                  x="80"
                  y="0"
                  textAnchor="end"
                  dominantBaseline="central"
                  fontSize={fontSize}
                  textLength={label.squeeze}
                  lengthAdjust={label.squeeze ? 'spacingAndGlyphs' : undefined}
                >
                  {label.text}
                </text>
              )
            })}
          </g>
          <circle r="9" style={{ fill: 'var(--card)', stroke: 'var(--ink)' }} strokeWidth="0.8" />
          <circle r="3.4" style={{ fill: 'var(--m1)' }} />
          <g ref={pointer} className="wheel-pointer">
            <path d="M0 -84 C-3.4 -92 -6.4 -97 -6.4 -103 A6.4 6.4 0 0 1 6.4 -103 C6.4 -97 3.400 -92 0 -84 Z" style={{ fill: 'var(--m1)', stroke: 'var(--bg)' }} strokeWidth="1.2" />
            <circle cx="0" cy="-103" r="2.1" style={{ fill: 'var(--bg)' }} />
          </g>
        </>
      )}
    </svg>
  )
})
