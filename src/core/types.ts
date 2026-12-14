import type { OutfitId } from '../kara/kara'

export interface GeoPoint {
  lat: number
  lon: number
  label: string
}

/** 'no' means the map says the place does not deliver itself; a delivery app may still carry it. */
export type Delivery = 'yes' | 'likely' | 'unknown' | 'no'
/**
 * Whether a place is on DoorDash, as far as the app can tell without asking DoorDash.
 * 'listed': the map entry links to DoorDash or names it as a delivery partner.
 * 'chain': a chain that DoorDash carries in most of the US (the app's own list, not checked with DoorDash).
 * 'unknown': no sign either way. Many local places are on DoorDash with no sign on the map.
 */
export type DoorDash = 'listed' | 'chain' | 'unknown'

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
  /** The map's own cuisine words for the place, lower case with spaces, e.g. ['italian', 'steak house']. */
  cuisines: string[]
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
  /** Cuisine words such as 'italian' or 'ethiopian', matched against what the map says about each place. */
  includeCuisines: string[]
  excludeCuisines: string[]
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
  /** Words the filter could not use. */
  unmatched: string[]
}

/** Words the filter learns from the places that are loaded: their cuisines and their names. */
export interface NearbyWords {
  /** Cuisine word to its chip label. */
  cuisines: ReadonlyMap<string, string>
  /** Normalised place name to the name as written. */
  names: ReadonlyMap<string, string>
}

/** A theme is a set of colours and shapes on one of two page designs. */
export type ThemeId = 'classic' | 'pastel' | 'midnight' | 'citypop' | 'drivein' | 'minimal'
/** The two ways to pick: the wheel, or a ball dropped through pegs. */
export type PickerId = 'wheel' | 'plinko'
/** The page design a theme is drawn on: 'anime' has Kara and the cel look, 'zen' is the plain one. */
export type ThemeFamily = 'anime' | 'zen'

export const THEMES: readonly { id: ThemeId; name: string; note: string; family: ThemeFamily; chrome: string; swatch: readonly string[]; outfit: OutfitId }[] = [
  { id: 'classic', name: 'Classic', note: '90s cel anime', family: 'anime', chrome: '#8D97EE', swatch: ['#F2508F', '#FFD23C', '#38B6E6', '#1B1740'], outfit: 'classic' },
  { id: 'pastel', name: 'Pastel', note: 'Soft and cute', family: 'anime', chrome: '#F6DDEA', swatch: ['#F3B6CF', '#FBEBB5', '#B9D6F2', '#CDBFEA'], outfit: 'pastel' },
  { id: 'midnight', name: 'Midnight', note: 'Dark, street racing', family: 'anime', chrome: '#0E0D1A', swatch: ['#12111F', '#FF2E88', '#22D3EE', '#FFD83A'], outfit: 'midnight' },
  { id: 'citypop', name: 'City Pop', note: 'Sunset by the sea', family: 'anime', chrome: '#F6A98C', swatch: ['#FF7A66', '#F7C04A', '#2BA6A6', '#16305C'], outfit: 'citypop' },
  { id: 'drivein', name: 'Drive-In', note: 'Cherry and mint diner', family: 'anime', chrome: '#E0474C', swatch: ['#E0474C', '#FFF8EC', '#7FD1B9', '#FFD66B'], outfit: 'drivein' },
  { id: 'minimal', name: 'Minimal', note: 'Quiet, warm colours', family: 'zen', chrome: '#F1ECE2', swatch: ['#C65A3A', '#D7A13B', '#8AA189', '#5F84A2'], outfit: 'classic' },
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
  /** True once the theme was chosen in Settings, so a later change of the default leaves it alone. */
  themePicked: boolean
  /** Which picker is on the screen. */
  picker: PickerId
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
  /** The reviewer's drawing stands by the status and speaks after a pick. Off hides it. */
  reviewerShown: boolean
  /** Only places that are on DoorDash, as far as the app can tell, go on the wheel. */
  doorDashOnly: boolean
}
