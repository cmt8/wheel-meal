import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import type { Place, ThemeFamily } from '../core/types'
import { boardFor, dealBoard, dropPath, slotLines, slotOfColumn } from '../core/plinko'
import type { WheelHandle } from './Wheel'

interface Props {
  places: Place[]
  theme: ThemeFamily
  /** Called each time the ball strikes a peg. `slow` is true in the lower rows. */
  onTick?: (slow: boolean) => void
}

// The board is drawn in the same box as the wheel, so swapping the two moves nothing else.
const VIEW_W = 220
const LEFT = 9
const RIGHT = 211
const FIELD_TOP = 7
const START_Y = 19
const PEG_TOP = 36
const PEG_STEP = 11.6
const SLOT_TOP = 152
const SLOT_BOTTOM = 225
const PEG_R = 2.1
const CANDY = ['var(--w1)', 'var(--w2)', 'var(--w3)', 'var(--w4)', 'var(--w5)', 'var(--w6)']
const QUIET = ['var(--m1)', 'var(--m2)', 'var(--m3)', 'var(--m4)']

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * The Plinko board. It takes the same places as the wheel and answers to the same `spin` call:
 * the ball is dropped, strikes a peg in every row, and comes to rest in the slot of the pick.
 */
export const Plinko = forwardRef<WheelHandle, Props>(function Plinko({ places, theme, onTick }, ref) {
  const board = useMemo(() => boardFor(places.length), [places.length])
  const [shown, setShown] = useState<Place[]>(() => places.slice(0, board.slots))
  const [lit, setLit] = useState<number | null>(null)
  const ball = useRef<SVGGElement>(null)
  const pegs = useRef<SVGGElement>(null)
  const tickRef = useRef(onTick)
  tickRef.current = onTick
  const run = useRef(0)

  const half = (RIGHT - LEFT) / (2 * board.cols)
  const x = (h: number) => LEFT + h * half
  const ballR = Math.min(5.4, half * 0.46)
  const rowY = (k: number) => PEG_TOP + k * PEG_STEP
  const moveBall = (bx: number, by: number) => ball.current?.setAttribute('transform', `translate(${bx.toFixed(2)} ${by.toFixed(2)})`)

  // A new set of places clears the board and puts the ball back at the top.
  useEffect(() => {
    run.current++
    setShown(places.slice(0, board.slots))
    setLit(null)
    moveBall(x(board.cols), START_Y)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [places])

  useImperativeHandle(ref, () => ({
    spin(winner: number) {
      return new Promise<void>((resolve) => {
        const mine = ++run.current
        const deal = dealBoard(places, winner, board.slots)
        setShown(deal.shown)
        setLit(null)
        // The ball may land over any of the peg columns that drain into the winning slot.
        const column = deal.slot * board.per + Math.floor(Math.random() * board.per)
        const path = dropPath(board, column)
        const pace = reducedMotion() ? 0.3 : theme === 'zen' ? 1.3 : 1
        // The points the ball passes through: its start, the top of a peg in each row, the slot floor.
        const stops: { x: number; y: number; ms: number }[] = [{ x: x(path[0]), y: START_Y, ms: 0 }]
        for (let k = 0; k < board.rows; k++) {
          stops.push({ x: x(path[k]), y: rowY(k) - PEG_R - ballR, ms: (k === 0 ? 330 : 235 + k * 9) * pace })
        }
        const floor = SLOT_BOTTOM - ballR - 2.2
        stops.push({ x: x(path[board.rows]), y: floor, ms: 520 * pace })
        const settle = 320 * pace
        let segment = 1
        let began = performance.now()

        const frame = (now: number) => {
          if (mine !== run.current) return resolve()
          if (segment >= stops.length) {
            // one small bounce on the floor of the slot
            const u = Math.min(1, (now - began) / settle)
            moveBall(stops[stops.length - 1].x, floor - 5 * Math.sin(u * Math.PI) * (1 - u * 0.4))
            if (u < 1) return void requestAnimationFrame(frame)
            moveBall(stops[stops.length - 1].x, floor)
            setLit(slotOfColumn(board, column))
            return resolve()
          }
          const from = stops[segment - 1]
          const to = stops[segment]
          const t = Math.min(1, (now - began) / to.ms)
          // Off a peg the ball hops up a little, then falls faster and faster to the next one.
          const hop = segment === 1 ? 0 : 3.4 * Math.sin(Math.PI * t) * (1 - t)
          moveBall(from.x + (to.x - from.x) * (segment === 1 ? 0 : t), from.y + (to.y - from.y) * t * t - hop)
          if (t >= 1) {
            if (segment <= board.rows) {
              const row = segment - 1
              tickRef.current?.(row > board.rows * 0.55)
              const peg = pegs.current?.querySelector<SVGCircleElement>(`[data-peg="${row}:${path[row]}"]`)
              peg?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.9)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' })
            }
            segment++
            began = now
          }
          requestAnimationFrame(frame)
        }
        // The slots are filled first, then the ball goes.
        moveBall(stops[0].x, stops[0].y)
        setTimeout(() => {
          began = performance.now()
          requestAnimationFrame(frame)
        }, reducedMotion() ? 60 : 260)
      })
    },
  }))

  const slotW = (RIGHT - LEFT) / board.slots
  const fontSize = board.slots >= 8 ? 6.6 : board.slots >= 6 ? 7.4 : board.slots >= 4 ? 8.4 : 9.4
  // The ball comes to rest on the floor of the slot, so names start above it.
  const labelFrom = SLOT_BOTTOM - 2 * ballR - 5
  const perLine = Math.floor((labelFrom - SLOT_TOP - 3) / (fontSize * 0.55))
  const maxLines = Math.max(1, Math.floor((slotW - 5) / (fontSize * 1.12)))
  const zen = theme === 'zen'
  const colours = zen ? QUIET : CANDY

  const pegList: { row: number; h: number }[] = []
  for (let k = 0; k < board.rows; k++) {
    for (let h = k % 2 === 0 ? 1 : 2; h <= 2 * board.cols - 1; h += 2) pegList.push({ row: k, h })
  }

  return (
    <svg className={'wheel plinko' + (lit !== null ? ' has-pick' : '')} viewBox={`0 -2 ${VIEW_W} 236`} role="img" aria-label={`Plinko board with ${shown.length} of ${places.length} places`}>
      <rect className="plinko-frame" x={LEFT - 6} y={FIELD_TOP - 6} width={RIGHT - LEFT + 12} height={SLOT_BOTTOM - FIELD_TOP + 12} rx={zen ? 3 : 11} />
      <rect className="plinko-field" x={LEFT} y={FIELD_TOP} width={RIGHT - LEFT} height={SLOT_BOTTOM - FIELD_TOP} rx={zen ? 1 : 6} />
      <g className="plinko-slots">
        {shown.map((p, i) => {
          let fill = colours[i % colours.length]
          if (i === shown.length - 1 && i > 0 && fill === colours[0]) fill = colours[Math.min(3, colours.length - 1)]
          const lines = slotLines(p.name, perLine, maxLines)
          const cx = LEFT + (i + 0.5) * slotW
          return (
            <g key={`${i}:${p.id}`} data-name={p.name} className={'plinko-slot' + (lit === i ? ' lit' : '')}>
              <rect x={LEFT + i * slotW} y={SLOT_TOP} width={slotW} height={SLOT_BOTTOM - SLOT_TOP} style={{ fill }} />
              {zen && <rect className="plinko-wash" x={LEFT + i * slotW} y={SLOT_TOP} width={slotW} height={SLOT_BOTTOM - SLOT_TOP - 3.5} />}
              <text className="wheel-label" dominantBaseline="central" transform={`translate(${cx.toFixed(2)} ${labelFrom.toFixed(2)}) rotate(-90)`} fontSize={fontSize}>
                {lines.map((line, n) => (
                  <tspan key={n} x="0" y={((n - (lines.length - 1) / 2) * fontSize * 1.12).toFixed(2)} dominantBaseline="central">
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          )
        })}
        {Array.from({ length: board.slots + 1 }, (_, i) => (
          <line key={i} className="plinko-wall" x1={LEFT + i * slotW} y1={SLOT_TOP - (i === 0 || i === board.slots ? 0 : 5)} x2={LEFT + i * slotW} y2={SLOT_BOTTOM} />
        ))}
      </g>
      <g ref={pegs} className="plinko-pegs">
        {pegList.map(({ row, h }) => (
          <circle key={`${row}:${h}`} data-peg={`${row}:${h}`} className={(row + (h >> 1)) % 2 ? 'a' : 'b'} cx={x(h)} cy={rowY(row)} r={PEG_R} />
        ))}
      </g>
      <g ref={ball} className="plinko-ball" transform={`translate(${x(board.cols).toFixed(2)} ${START_Y})`}>
        <circle r={ballR} />
        {!zen && <circle className="shine" cx={-ballR * 0.3} cy={-ballR * 0.34} r={ballR * 0.28} />}
      </g>
    </svg>
  )
})
