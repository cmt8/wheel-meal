// Turns plain words such as "chicken or tacos, no pizza, within 2 miles" into a filter.
// Rules only: no AI and no network.

import { BRANDS, CATEGORIES, FILLER, VIBES, categoryById } from './foodbook'
import { normalize } from './text'
import type { Chip, ParsedQuery, PlaceFilter } from './types'

const METERS_PER_MILE = 1609.344
const NEG = 'zzneg'

type Hit =
  | { kind: 'term'; term: string; label: string }
  | { kind: 'categories'; ids: string[] }

/** Every phrase the parser knows, keyed by its normalised words. Brands win over categories. */
const PHRASES: Map<string, Hit> = (() => {
  const map = new Map<string, Hit>()
  const put = (phrase: string, hit: Hit) => {
    const key = normalize(phrase)
    if (key && !map.has(key)) map.set(key, hit)
  }
  for (const b of BRANDS) {
    const hit: Hit = { kind: 'term', term: b.term, label: b.name }
    put(b.name, hit)
    put(b.term, hit)
    for (const alias of b.aliases ?? []) put(alias, hit)
  }
  for (const c of CATEGORIES) {
    for (const s of c.synonyms) put(s, { kind: 'categories', ids: [c.id] })
    put(c.label, { kind: 'categories', ids: [c.id] })
  }
  for (const [word, ids] of Object.entries(VIBES)) put(word, { kind: 'categories', ids })
  return map
})()

const MAX_PHRASE_WORDS = 4

const NUMBER_WORDS: Record<string, number> = {
  'half a': 0.5, half: 0.5, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10,
}

const NEGATION_PHRASES = [
  'not in the mood for', 'anything but', 'anything except', 'do not want', 'dont want', 'no more',
  'sick of', 'tired of', 'other than',
]
const NEGATION_WORDS = new Set(['no', 'not', 'never', 'without', 'except', 'hate', 'skip', 'nothing', 'avoid', NEG])

export const EMPTY_FILTER: PlaceFilter = {
  includeCategories: [], excludeCategories: [], includeTerms: [], excludeTerms: [],
  maxDistanceM: null, openNow: false, deliveryOnly: false,
}

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

export function parseQuery(input: string, drop: Iterable<string> = []): ParsedQuery {
  let text = input.toLowerCase().replace(/['’‘`]/g, '')

  // 1. Pull out the patterns that are not food words.
  let maxDistanceM: number | null = null
  let distanceLabel = ''
  text = text.replace(
    /(?:\b(?:within|under|less than|max|maximum|inside)\s+|<\s*)?(\d+(?:\.\d+)?|half a|\ban|\ba|\bone|\btwo|\bthree|\bfour|\bfive|\bten)\s*(miles?|mi|kilometers?|kilometres?|km)\b/g,
    (_m, amount: string, unit: string) => {
      const n = NUMBER_WORDS[amount.trim()] ?? parseFloat(amount)
      if (!Number.isFinite(n) || n <= 0) return ' '
      const km = unit.startsWith('k')
      maxDistanceM = km ? n * 1000 : n * METERS_PER_MILE
      distanceLabel = `Within ${formatNumber(n)} ${km ? 'km' : 'mi'}`
      return ' , '
    },
  )
  text = text.replace(/\bwalking distance\b/g, () => {
    maxDistanceM ??= 805
    distanceLabel ||= 'Walking distance'
    return ' , '
  })
  text = text.replace(/\b(close by|close|nearby|near me)\b/g, () => {
    maxDistanceM ??= METERS_PER_MILE
    distanceLabel ||= 'Within 1 mi'
    return ' , '
  })

  let openNow = false
  text = text.replace(/\b(thats |that is |is |are )?open( now| late| right now)?\b/g, () => {
    openNow = true
    return ' , '
  })

  let deliveryOnly = false
  text = text.replace(/\b(delivery only|must deliver|(that|who|which) delivers?|delivers|with delivery)\b/g, () => {
    deliveryOnly = true
    return ' , '
  })

  for (const phrase of NEGATION_PHRASES) text = text.split(phrase).join(` ${NEG} `)

  // 2. Clauses, 3. negation, 4. phrase matching.
  const incCats: string[] = []
  const excCats: string[] = []
  const incTerms: string[] = []
  const excTerms: string[] = []
  const termLabels = new Map<string, string>()
  const unmatched: string[] = []
  const push = (list: string[], v: string) => { if (!list.includes(v)) list.push(v) }

  const clauses = text.split(/[,;.!?]|\bbut\b|\band\b/)
  for (const clause of clauses) {
    const words = normalize(clause).split(' ').filter(Boolean)
    let negative = false
    let i = 0
    while (i < words.length) {
      if (NEGATION_WORDS.has(words[i])) {
        negative = true
        i++
        continue
      }
      let matched = false
      for (let len = Math.min(MAX_PHRASE_WORDS, words.length - i); len >= 1; len--) {
        const phrase = words.slice(i, i + len).join(' ')
        const hit = PHRASES.get(phrase)
        if (!hit) continue
        if (hit.kind === 'term') {
          push(negative ? excTerms : incTerms, hit.term)
          termLabels.set(hit.term, hit.label)
        } else {
          for (const id of hit.ids) push(negative ? excCats : incCats, id)
        }
        i += len
        matched = true
        break
      }
      if (matched) continue
      if (!FILLER.has(words[i])) push(unmatched, words[i])
      i++
    }
  }

  // 5. Exclusion wins.
  const dropped = new Set(drop)
  const keep = (id: string) => !dropped.has(id)
  const filter: PlaceFilter = {
    includeCategories: incCats.filter((c) => !excCats.includes(c) && keep(`include_category:${c}`)),
    excludeCategories: excCats.filter((c) => keep(`exclude_category:${c}`)),
    includeTerms: incTerms.filter((t) => !excTerms.includes(t) && keep(`include_term:${t}`)),
    excludeTerms: excTerms.filter((t) => keep(`exclude_term:${t}`)),
    maxDistanceM: keep('max_distance') ? maxDistanceM : null,
    openNow: openNow && keep('open_now'),
    deliveryOnly: deliveryOnly && keep('delivery_only'),
  }

  // 6. Chips.
  const chips: Chip[] = [
    ...filter.includeCategories.map((c): Chip => ({ id: `include_category:${c}`, kind: 'include', label: categoryById(c).label })),
    ...filter.includeTerms.map((t): Chip => ({ id: `include_term:${t}`, kind: 'include', label: termLabels.get(t) ?? t })),
    ...filter.excludeCategories.map((c): Chip => ({ id: `exclude_category:${c}`, kind: 'exclude', label: categoryById(c).noLabel })),
    ...filter.excludeTerms.map((t): Chip => ({ id: `exclude_term:${t}`, kind: 'exclude', label: `Not ${termLabels.get(t) ?? t}` })),
  ]
  if (filter.maxDistanceM != null) chips.push({ id: 'max_distance', kind: 'distance', label: distanceLabel })
  if (filter.openNow) chips.push({ id: 'open_now', kind: 'flag', label: 'Open now' })
  if (filter.deliveryOnly) chips.push({ id: 'delivery_only', kind: 'flag', label: 'Delivery only' })

  return { filter, chips, unmatched }
}
