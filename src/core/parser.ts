// Turns plain words such as "chicken or tacos, no pizza, within 2 miles" into a filter.
// Rules only: no AI and no network.

import { BRANDS, CATEGORIES, FILLER, VIBES, WORLD_CUISINES, categoryById, cuisineLabel } from './foodbook'
import { normalize } from './text'
import type { Chip, NearbyWords, ParsedQuery, Place, PlaceFilter } from './types'

const METERS_PER_MILE = 1609.344
const NEG = 'zzneg'

type Hit =
  | { kind: 'term'; term: string; label: string }
  | { kind: 'categories'; ids: string[] }
  | { kind: 'cuisine'; term: string }

/**
 * Every phrase the parser knows before any place is loaded, keyed by its normalised words.
 * Chains win over food types, and food types win over cuisines.
 */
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
  for (const c of WORLD_CUISINES) {
    put(c.term, { kind: 'cuisine', term: c.term })
    for (const alias of c.aliases ?? []) put(alias, { kind: 'cuisine', term: c.term })
  }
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

const NO_NEARBY: NearbyWords = { cuisines: new Map(), names: new Map() }

/**
 * The words the loaded places add to the filter: every cuisine word the map has on one of them,
 * and their names, so a place or a cuisine that is nearby can be named even if the app has no entry for it.
 */
export function nearbyWords(places: readonly Place[]): NearbyWords {
  const cuisines = new Map<string, string>()
  const names = new Map<string, string>()
  const title = (words: string[]) => words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
  const empty = (w: string) => FILLER.has(w) || NEGATION_WORDS.has(w)
  for (const place of places) {
    for (const c of place.cuisines) {
      if (!cuisines.has(c) && c.length >= 3 && !c.split(' ').every(empty)) cuisines.set(c, cuisineLabel(c))
    }
  }
  // A name counts only if some word in it is its own: "Mexican Food" stays the food type, not one place.
  const ordinary = (w: string) => empty(w) || PHRASES.has(w) || cuisines.has(w)
  const usable = (words: string[]) => words.join('').length >= 3 && !words.every(ordinary)
  for (const place of places) {
    const words = normalize(place.name).split(' ').filter(Boolean)
    const from = words[0] === 'the' ? 1 : 0
    // The whole name, with or without a leading "the", and its first two or three words.
    for (const start of from ? [0, from] : [0]) {
      const rest = words.slice(start)
      if (rest.length > 0 && rest.length <= MAX_PHRASE_WORDS && usable(rest) && !names.has(rest.join(' '))) names.set(rest.join(' '), place.name)
      for (let len = 2; len < Math.min(rest.length, MAX_PHRASE_WORDS + 1); len++) {
        const part = rest.slice(0, len)
        if (usable(part) && !names.has(part.join(' '))) names.set(part.join(' '), title(part))
      }
    }
  }
  return { cuisines, names }
}

export const EMPTY_FILTER: PlaceFilter = {
  includeCategories: [], excludeCategories: [], includeTerms: [], excludeTerms: [],
  includeCuisines: [], excludeCuisines: [],
  maxDistanceM: null, openNow: false, deliveryOnly: false,
}

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

export function parseQuery(input: string, drop: Iterable<string> = [], nearby: NearbyWords = NO_NEARBY): ParsedQuery {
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
  const incCuisines: string[] = []
  const excCuisines: string[] = []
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
        const hit: Hit | undefined =
          PHRASES.get(phrase) ??
          (nearby.cuisines.has(phrase)
            ? { kind: 'cuisine', term: phrase }
            : nearby.names.has(phrase)
              ? { kind: 'term', term: phrase, label: nearby.names.get(phrase)! }
              : undefined)
        if (!hit) continue
        if (hit.kind === 'term') {
          push(negative ? excTerms : incTerms, hit.term)
          termLabels.set(hit.term, hit.label)
        } else if (hit.kind === 'cuisine') {
          push(negative ? excCuisines : incCuisines, hit.term)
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
    includeCuisines: incCuisines.filter((c) => !excCuisines.includes(c) && keep(`include_cuisine:${c}`)),
    excludeCuisines: excCuisines.filter((c) => keep(`exclude_cuisine:${c}`)),
    maxDistanceM: keep('max_distance') ? maxDistanceM : null,
    openNow: openNow && keep('open_now'),
    deliveryOnly: deliveryOnly && keep('delivery_only'),
  }

  // 6. Chips.
  const chips: Chip[] = [
    ...filter.includeCategories.map((c): Chip => ({ id: `include_category:${c}`, kind: 'include', label: categoryById(c).label })),
    ...filter.includeCuisines.map((c): Chip => ({ id: `include_cuisine:${c}`, kind: 'include', label: cuisineLabel(c) })),
    ...filter.includeTerms.map((t): Chip => ({ id: `include_term:${t}`, kind: 'include', label: termLabels.get(t) ?? t })),
    ...filter.excludeCategories.map((c): Chip => ({ id: `exclude_category:${c}`, kind: 'exclude', label: categoryById(c).noLabel })),
    ...filter.excludeCuisines.map((c): Chip => ({ id: `exclude_cuisine:${c}`, kind: 'exclude', label: `No ${cuisineLabel(c)}` })),
    ...filter.excludeTerms.map((t): Chip => ({ id: `exclude_term:${t}`, kind: 'exclude', label: `Not ${termLabels.get(t) ?? t}` })),
  ]
  if (filter.maxDistanceM != null) chips.push({ id: 'max_distance', kind: 'distance', label: distanceLabel })
  if (filter.openNow) chips.push({ id: 'open_now', kind: 'flag', label: 'Open now' })
  if (filter.deliveryOnly) chips.push({ id: 'delivery_only', kind: 'flag', label: 'Delivery only' })

  return { filter, chips, unmatched }
}
