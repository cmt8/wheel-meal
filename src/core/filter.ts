import { cuisineLabel, worldCuisine } from './foodbook'
import { containsTerm, normalize } from './text'
import type { ParsedQuery, Place, PlaceFilter } from './types'

const nameText = (place: Place) => normalize(`${place.name} ${place.brand ?? ''}`)

/**
 * True when the map says the place serves this cuisine: the word, or a narrower one that belongs
 * to it, is among the place's cuisine words or in its name.
 */
export function servesCuisine(place: Place, cuisine: string, text = nameText(place)): boolean {
  const words = [cuisine, ...(worldCuisine(cuisine)?.also ?? [])]
  return words.some((w) => place.cuisines.some((c) => c === w || containsTerm(c, w)) || containsTerm(text, w))
}

/** The places that pass the filter, in the order given. */
export function applyFilter(places: readonly Place[], filter: PlaceFilter): Place[] {
  const hasIncludes = filter.includeCategories.length > 0 || filter.includeTerms.length > 0 || filter.includeCuisines.length > 0
  return places.filter((place) => {
    const text = nameText(place)
    const inCategory = (ids: string[]) => ids.some((id) => place.categories.includes(id))
    const hasTerm = (terms: string[]) => terms.some((t) => containsTerm(text, t))
    const hasCuisine = (cuisines: string[]) => cuisines.some((c) => servesCuisine(place, c, text))

    if (inCategory(filter.excludeCategories) || hasTerm(filter.excludeTerms) || hasCuisine(filter.excludeCuisines)) return false
    if (hasIncludes && !inCategory(filter.includeCategories) && !hasTerm(filter.includeTerms) && !hasCuisine(filter.includeCuisines)) return false
    if (filter.maxDistanceM != null && place.distanceM > filter.maxDistanceM) return false
    if (filter.openNow && place.openNow === false) return false
    if (filter.deliveryOnly && (place.delivery === 'unknown' || place.delivery === 'no')) return false
    return true
  })
}

const quoted = (words: string[]) => words.map((w) => `\u201c${w}\u201d`)
const listed = (items: string[], join: string) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} ${join} ${items[items.length - 1]}`)

/**
 * Plain sentences about the parts of the filter that did nothing: a cuisine the map has no place
 * for nearby, and words the filter could not use. `radiusMiles` is null until places are loaded.
 */
export function filterNotes(parsed: ParsedQuery, places: readonly Place[], radiusMiles: number | null): string[] {
  const notes: string[] = []
  if (radiusMiles != null) {
    const absent = [...parsed.filter.includeCuisines, ...parsed.filter.excludeCuisines].filter(
      (c) => !places.some((p) => servesCuisine(p, c)),
    )
    if (absent.length) notes.push(`The map has no ${listed(absent.map(cuisineLabel), 'or')} places within ${radiusMiles} mi.`)
  }
  if (parsed.unmatched.length === 1) {
    notes.push(`Skipped ${quoted(parsed.unmatched)[0]}. It isn't a food, a cuisine, a chain or a place nearby.`)
  } else if (parsed.unmatched.length > 1) {
    notes.push(`Skipped ${listed(quoted(parsed.unmatched), 'and')}. They aren't foods, cuisines, chains or places nearby.`)
  }
  return notes
}
