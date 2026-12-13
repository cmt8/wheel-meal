export interface GeoPoint {
  lat: number
  lon: number
  label: string
}

/** 'no' means the map says the place does not deliver itself; a delivery app may still carry it. */
export type Delivery = 'yes' | 'likely' | 'unknown' | 'no'

/**
 * How sure the app is that DoorDash carries the place. DoorDash offers no lookup a page can ask,
 * so this is read from the map: 'listed' when the map entry itself points at DoorDash, 'likely'
 * for fast food, chains and places tagged for delivery, 'unknown' for the rest.
 */
export type DoorDash = 'listed' | 'likely' | 'unknown'

export interface PlaceLinks {
  /** The place's own DoorDash page when the map gives one, else a DoorDash search for its name. */
  doordash: string
  maps: string
  website?: string
}

/** One place the wheel can land on. */
export interface Place {
  id: string
  name: string
  brand?: string
  category: string
  categories: string[]
  categoryLabel: string
  emoji: string
  lat: number
  lon: number
  distanceM: number
  address?: string
  /** true, false, or null when the hours are missing or too unusual to read. */
  openNow: boolean | null
  hours?: string
  delivery: Delivery
  doorDash: DoorDash
  /** Fast food, a chain, or a place the map tags for delivery. These come up on the wheel more often. */
  quick: boolean
  locationsNearby: number
  links: PlaceLinks
}

/** The structured filter that the plain-words text turns into. */
export interface PlaceFilter {
  includeCategories: string[]
  excludeCategories: string[]
  includeTerms: string[]
  excludeTerms: string[]
  maxDistanceM: number | null
  openNow: boolean
  deliveryOnly: boolean
}

export type ChipKind = 'include' | 'exclude' | 'distance' | 'flag'

/** One part of the filter as the app understood it, shown as a removable chip. */
export interface Chip {
  id: string
  kind: ChipKind
  label: string
}

export interface ParsedQuery {
  filter: PlaceFilter
  chips: Chip[]
  unmatched: string[]
}

export type ThemeId = 'anime' | 'zen'

export interface HistoryEntry {
  name: string
  emoji: string
  at: number
}

export interface Settings {
  theme: ThemeId
  sound: boolean
  haptics: boolean
  /** How many places are dealt onto the wheel. 0 means every place that passes the filter. */
  wheelSize: number
  radiusMiles: number
  location: GeoPoint | null
  query: string
  history: HistoryEntry[]
  /** Reviews section shows Wayne Dang's channel in place of Reviewbrah's. */
  wayneMode: boolean
}
