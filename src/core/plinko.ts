// The Plinko board's maths. A ball falls through rows of pegs and lands in a slot. The pick is
// made first, the same fair way as on the wheel, and the ball is then given a path that ends in
// the slot holding that pick. Every path the pegs allow to that slot is equally likely.

import type { Rng } from './wheel'

/** The most slots the board shows. With more places than this, each drop puts a fresh set on the board. */
export const PLINKO_SLOTS = 8
export const PLINKO_ROWS = 10

export interface Board {
  /** Slots along the bottom, one place in each. */
  slots: number
  /** Peg columns under each slot. A board with few slots still gets a full field of pegs. */
  per: number
  /** Peg columns across the board. */
  cols: number
  rows: number
}

export function boardFor(count: number): Board {
  const slots = Math.max(1, Math.min(PLINKO_SLOTS, Math.floor(count)))
  const per = Math.max(1, Math.ceil(6 / slots))
  return { slots, per, cols: slots * per, rows: PLINKO_ROWS }
}

/**
 * Which places sit in the slots for a drop, and which slot holds the winner. With no more places
 * than slots, every place keeps its slot. With more, the winner is joined by others drawn at random.
 */
export function dealBoard<T>(places: readonly T[], winner: number, slots: number, rng: Rng = Math.random): { shown: T[]; slot: number } {
  if (places.length <= slots) return { shown: [...places], slot: winner }
  const others = places.filter((_, i) => i !== winner)
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[others[i], others[j]] = [others[j], others[i]]
  }
  const shown = others.slice(0, slots - 1)
  const slot = Math.min(slots - 1, Math.floor(rng() * slots))
  shown.splice(slot, 0, places[winner])
  return { shown, slot }
}

/**
 * The ball's path, in half-columns from the left wall: one position before each row of pegs and a
 * last one in the slot. Column c has its centre at position 2c + 1. Each peg knocks the ball one
 * half-column left or right, and it never leaves the board.
 */
export function dropPath(board: Board, column: number, rng: Rng = Math.random): number[] {
  const { cols, rows } = board
  const max = 2 * cols - 1
  const target = 2 * Math.min(cols - 1, Math.max(0, column)) + 1
  // ways[k][h]: how many paths reach the target from position h with k rows still to fall through.
  const ways: number[][] = [Array.from({ length: max + 2 }, (_, h) => (h === target ? 1 : 0))]
  for (let k = 1; k <= rows; k++) {
    const prev = ways[k - 1]
    ways.push(Array.from({ length: max + 2 }, (_, h) => (h < 1 || h > max ? 0 : (h - 1 >= 1 ? prev[h - 1] : 0) + (h + 1 <= max ? prev[h + 1] : 0))))
  }
  // Start over a column near the middle, as near as still lets the ball reach its slot.
  const starts: number[] = []
  for (let h = 1; h <= max; h += 2) if (ways[rows][h] > 0) starts.push(h)
  const near = starts.filter((h) => Math.abs(h - cols) <= 2)
  const pool = near.length ? near : [starts.reduce((best, h) => (Math.abs(h - cols) < Math.abs(best - cols) ? h : best), starts[0])]
  let h = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]
  const path = [h]
  for (let k = rows; k >= 1; k--) {
    const left = h - 1 >= 1 ? ways[k - 1][h - 1] : 0
    const right = h + 1 <= max ? ways[k - 1][h + 1] : 0
    h = rng() * (left + right) < left ? h - 1 : h + 1
    path.push(h)
  }
  return path
}

/** The slot a peg column drains into. */
export function slotOfColumn(board: Board, column: number): number {
  return Math.min(board.slots - 1, Math.floor(column / board.per))
}

/** A place name set on a few short lines for a slot, shortened if it still does not fit. */
export function slotLines(name: string, perLine: number, maxLines: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of name.trim().split(/\s+/)) {
    if (!line) line = word
    else if ((line + ' ' + word).length <= perLine) line += ' ' + word
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  const kept = lines.slice(0, Math.max(1, maxLines))
  if (lines.length > kept.length) kept[kept.length - 1] += '…'
  return kept.map((text) => (text.length > perLine + 1 ? text.slice(0, Math.max(1, perLine)).trimEnd() + '…' : text))
}
