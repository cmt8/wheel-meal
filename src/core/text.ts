import { BRANDS, type Brand } from './foodbook'

/** Lower-case, strip accents, drop apostrophes, turn every other non-alphanumeric run into one space. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’‘`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * True when `term` appears in `text` as whole words, allowing a trailing "s"
 * ("mcdonald" matches "mcdonalds", but "sonic" does not match "sonically"). Both are normalised.
 */
export function containsTerm(text: string, term: string): boolean {
  let from = 0
  for (;;) {
    const at = text.indexOf(term, from)
    if (at < 0) return false
    const startOk = at === 0 || text[at - 1] === ' '
    let end = at + term.length
    if (text[end] === 's') end++
    const endOk = end === text.length || text[end] === ' '
    if (startOk && endOk) return true
    from = at + 1
  }
}

/** The chain a map name or brand tag belongs to, if it is one the app knows. */
export function brandFor(...names: (string | undefined)[]): Brand | undefined {
  for (const raw of names) {
    if (!raw) continue
    const n = normalize(raw)
    if (!n) continue
    // Longest term first, so "taco bell" is tried before a shorter term could match.
    const hit = BRANDS_BY_LENGTH.find((b) => containsTerm(n, b.term))
    if (hit) return hit
  }
  return undefined
}

const BRANDS_BY_LENGTH = [...BRANDS].sort((a, b) => b.term.length - a.term.length)
