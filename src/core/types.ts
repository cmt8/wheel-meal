export interface GeoPoint {
  lat: number
  lon: number
  label: string
}

/** 'no' means the map says the place does not deliver itself; a delivery app may still carry it. */
export type Delivery = 'yes' | 'likely' | 'unknown' | 'no'

export interface PlaceLinks {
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

/** A theme is a set of colours and shapes on one of two page designs. */
export type ThemeId = 'classic' | 'pastel' | 'midnight' | 'citypop' | 'minimal'
/** The page design a theme is drawn on: 'anime' has Kara and the cel look, 'zen' is the plain one. */
export type ThemeFamily = 'anime' | 'zen'

export const THEMES: readonly { id: ThemeId; name: string; note: string; family: ThemeFamily; chrome: string; swatch: readonly string[] }[] = [
  { id: 'classic', name: 'Classic', note: '90s cel anime', family: 'anime', chrome: '#8D97EE', swatch: ['#F2508F', '#FFD23C', '#38B6E6', '#1B1740'] },
  { id: 'pastel', name: 'Pastel', note: 'Soft and cute', family: 'anime', chrome: '#F6DDEA', swatch: ['#F3B6CF', '#FBEBB5', '#B9D6F2', '#CDBFEA'] },
  { id: 'midnight', name: 'Midnight', note: 'Dark, street racing', family: 'anime', chrome: '#0E0D1A', swatch: ['#12111F', '#FF2E88', '#22D3EE', '#FFD83A'] },
  { id: 'citypop', name: 'City Pop', note: 'Sunset by the sea', family: 'anime', chrome: '#F6A98C', swatch: ['#FF7A66', '#F7C04A', '#2BA6A6', '#16305C'] },
  { id: 'minimal', name: 'Minimal', note: 'Plain and quiet', family: 'zen', chrome: '#F5F5F2', swatch: ['#F5F5F2', '#C9C9C4', '#77777A', '#1A1A1A'] },
]

export function themeInfo(id: ThemeId) {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}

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
