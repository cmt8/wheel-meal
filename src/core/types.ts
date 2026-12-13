export interface GeoPoint {
  lat: number
  lon: number
  label: string
}

export type Delivery = 'yes' | 'likely' | 'unknown'

export interface PlaceLinks {
  doordash: string
  ubereats: string
  grubhub: string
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
  wheelSize: number
  radiusMiles: number
  location: GeoPoint | null
  query: string
  history: HistoryEntry[]
  /** Reviews section shows Wayne Dang's channel in place of Reviewbrah's. */
  wayneMode: boolean
  /** The person's own YouTube Data API key, kept only in this browser. Empty when not set. */
  youtubeKey: string
}
