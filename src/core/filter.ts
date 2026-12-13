import { containsTerm, normalize } from './text'
import type { Place, PlaceFilter } from './types'

/** The places that pass the filter, in the order given. */
export function applyFilter(places: readonly Place[], filter: PlaceFilter): Place[] {
  const hasIncludes = filter.includeCategories.length > 0 || filter.includeTerms.length > 0
  return places.filter((place) => {
    const text = normalize(`${place.name} ${place.brand ?? ''}`)
    const inCategory = (ids: string[]) => ids.some((id) => place.categories.includes(id))
    const hasTerm = (terms: string[]) => terms.some((t) => containsTerm(text, t))

    if (inCategory(filter.excludeCategories) || hasTerm(filter.excludeTerms)) return false
    if (hasIncludes && !inCategory(filter.includeCategories) && !hasTerm(filter.includeTerms)) return false
    if (filter.maxDistanceM != null && place.distanceM > filter.maxDistanceM) return false
    if (filter.openNow && place.openNow === false) return false
    if (filter.deliveryOnly && (place.delivery === 'unknown' || place.delivery === 'no')) return false
    return true
  })
}
