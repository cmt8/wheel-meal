// The wheel's maths. Wedge i of n spans clockwise from i*360/n to (i+1)*360/n degrees from
// 12 o'clock when the rotation is 0. The pointer is fixed at 12 o'clock.

export type Rng = () => number

export const LANDING_MIN = 0.2
export const LANDING_MAX = 0.8

export function normalizeDeg(degrees: number): number {
  const d = degrees % 360
  return d < 0 ? d + 360 : d
}

/** A uniform random sample of at most `size` items, in random order. */
export function sample<T>(items: readonly T[], size: number, rng: Rng = Math.random): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, Math.max(0, size))
}

/**
 * A random sample of at most `size` items, in random order, where an item with weight 3 is about
 * three times as likely to be dealt as one with weight 1. Every item can still come up.
 */
export function sampleWeighted<T>(items: readonly T[], size: number, weight: (item: T) => number, rng: Rng = Math.random): T[] {
  // Efraimidis-Spirakis: order by u^(1/w), largest first.
  return items
    .map((item) => ({ item, key: Math.pow(Math.max(rng(), Number.EPSILON), 1 / Math.max(weight(item), 0.001)) }))
    .sort((a, b) => b.key - a.key)
    .slice(0, Math.max(0, size))
    .map((entry) => entry.item)
}

/** How much more often a quick place is dealt onto the wheel than a sit-down one. */
export const QUICK_WEIGHT = 3

export function pickWinner(count: number, rng: Rng = Math.random): number {
  return Math.min(count - 1, Math.floor(rng() * count))
}

/** The rotation to animate to so that wedge `winner` ends under the pointer after `turns` full turns. */
export function targetRotation(current: number, winner: number, count: number, turns: number, rng: Rng = Math.random): number {
  const wedge = 360 / count
  const f = LANDING_MIN + rng() * (LANDING_MAX - LANDING_MIN)
  const target = 360 - (winner + f) * wedge
  return current + normalizeDeg(target - current) + 360 * turns
}

/** Which wedge is under the pointer at this rotation. */
export function indexAtPointer(rotation: number, count: number): number {
  if (count <= 0) return -1
  return Math.min(count - 1, Math.floor(normalizeDeg(-rotation) / (360 / count)))
}

/** How many wedge boundaries pass the pointer when the wheel turns from one rotation to another. */
export function ticksCrossed(from: number, to: number, count: number): number {
  if (count <= 0) return 0
  const wedge = 360 / count
  return Math.abs(Math.floor(to / wedge) - Math.floor(from / wedge))
}
