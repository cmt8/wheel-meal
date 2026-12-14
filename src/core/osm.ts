// Finds places to eat near a point from OpenStreetMap, straight from the browser. No server, no key.

import { BRAND_CUISINES, CUISINES, NOT_ON_DOORDASH, categoryById } from './foodbook'
import { isOpenAt } from './hours'
import { brandFor, normalize } from './text'
import type { Delivery, DoorDash, GeoPoint, Place } from './types'

// Public Overpass servers, in the order they are tried. The first is tried at once; each next
// one starts when the one before fails or has been quiet for a few seconds. First answer wins.
export const OVERPASS_ENDPOINTS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://ovp.dresel.systems/api-na/interpreter',
  'https://overpass-api.de/api/interpreter',
]
const NOMINATIM = 'https://nominatim.openstreetmap.org'
const ZIPPOPOTAM = 'https://api.zippopotam.us/us'
const TIMEOUT_MS = 12_000
/** The server is told to give up after this long, so its answer arrives before the client stops waiting. */
const SERVER_TIMEOUT_S = 20
const OVERPASS_TIMEOUT_MS = 24_000
/** A server that has not answered this soon gets company: the next one is asked as well. */
const HEDGE_MS = 1_200

export type LookupErrorKind = 'unreachable' | 'not_found'

export class LookupError extends Error {
  /** One line per server tried, such as "overpass-api.de: HTTP 504". Never holds a location. */
  details: string[]
  constructor(public kind: LookupErrorKind, message: string, details: string[] = []) {
    super(message)
    this.details = details
  }
}

export interface OsmElement {
  type: string
  id: number
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
}

/**
 * What is looked up: every kind of place to eat. Bars and pubs are left out.
 */
export const FOOD_AMENITIES = ['fast_food', 'restaurant', 'cafe', 'ice_cream']
export const FOOD_SHOPS = ['bakery', 'pastry', 'ice_cream']

export function buildOverpassQuery(lat: number, lon: number, radiusM: number): string {
  const around = `(around:${Math.round(radiusM)},${lat.toFixed(5)},${lon.toFixed(5)})`
  // One exact match per kind is quicker for the server than one pattern over every amenity, and
  // "qt" lets it skip sorting the answer.
  return [
    `[out:json][timeout:${SERVER_TIMEOUT_S}];`,
    '(',
    ...FOOD_AMENITIES.map((kind) => `  nwr["amenity"="${kind}"]${around};`),
    ...FOOD_SHOPS.map((kind) => `  nwr["shop"="${kind}"]${around};`),
    ');',
    'out center tags qt;',
  ].join('\n')
}

export function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6_371_000
  const rad = Math.PI / 180
  const dLat = (lat2 - lat1) * rad
  const dLon = (lon2 - lon1) * rad
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(a))))
}

function categoriesFor(tags: Record<string, string>): string[] {
  const brand = brandFor(tags.brand, tags.name)
  if (brand) return [brand.category]
  const out: string[] = []
  for (const raw of (tags.cuisine ?? '').split(';')) {
    const id = CUISINES[raw.trim().toLowerCase()]
    if (id && !out.includes(id)) out.push(id)
  }
  if (out.length) return out
  if (tags.amenity === 'ice_cream' || tags.shop === 'ice_cream' || tags.shop === 'pastry') return ['dessert']
  if (tags.amenity === 'cafe') return ['coffee']
  if (tags.shop === 'bakery') return ['breakfast']
  return ['other']
}

/** The map's cuisine words for a place, lower case with spaces, plus what a known chain serves. */
function cuisinesFor(tags: Record<string, string>): string[] {
  const out: string[] = []
  for (const raw of (tags.cuisine ?? '').split(/[;,]/)) {
    const word = normalize(raw)
    if (word && !out.includes(word)) out.push(word)
  }
  const brand = brandFor(tags.brand, tags.name)
  for (const word of (brand && BRAND_CUISINES[brand.term]) || []) if (!out.includes(word)) out.push(word)
  return out
}

function httpsUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  const url = raw.trim()
  if (/^https?:\/\//i.test(url)) return url
  if (/^[\w-]+(\.[\w-]+)+/.test(url)) return `https://${url}`
  return undefined
}

/** True when a tag value is an https page on doordash.com. */
function isDoorDashPage(value: string): boolean {
  return value.split(';').some((part) => {
    const raw = part.trim()
    if (!/doordash\.com/i.test(raw)) return false
    try {
      const host = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname.toLowerCase()
      return host === 'doordash.com' || host.endsWith('.doordash.com')
    } catch {
      return false
    }
  })
}

/**
 * How sure the app is that a place is on DoorDash. Nothing here asks DoorDash itself, which has no
 * lookup a web page can use: it reads the map entry, then the app's list of chains.
 */
export function doorDashFor(tags: Record<string, string>, brand: { term: string; delivers: boolean } | undefined): DoorDash {
  const named = Object.entries(tags).some(([key, value]) => {
    if (/^(no|none)$/i.test(value.trim())) return false
    if (/doordash/i.test(key)) return true
    if (/^delivery(:|$)/i.test(key) && /\bdoor ?dash\b/i.test(value)) return true
    return isDoorDashPage(value)
  })
  if (named) return 'listed'
  if (brand?.delivers && !NOT_ON_DOORDASH.has(brand.term)) return 'chain'
  return 'unknown'
}

/** The places that are on DoorDash, as far as the app can tell. */
export function onDoorDash(places: readonly Place[]): Place[] {
  return places.filter((p) => p.doorDash !== 'unknown')
}

/**
 * Turns Overpass elements into places: one per name (the nearest), sorted nearest first.
 * Only an element with no name or no position is dropped.
 */
export function mapElements(elements: readonly OsmElement[], origin: { lat: number; lon: number }, now: Date): Place[] {
  const byName = new Map<string, Place>()
  for (const el of elements) {
    const tags = el.tags ?? {}
    const name = (tags.name ?? tags.brand ?? '').trim()
    const lat = el.lat ?? el.center?.lat
    const lon = el.lon ?? el.center?.lon
    if (!name || lat == null || lon == null) continue

    const brand = brandFor(tags.brand, tags.name)
    const categories = categoriesFor(tags)
    const category = categoryById(categories[0])
    const delivery: Delivery =
      tags.delivery === 'yes' || tags.delivery === 'only'
        ? 'yes'
        : brand?.delivers
          ? 'likely'
          : tags.delivery === 'no'
            ? 'no'
            : 'unknown'
    const quick = delivery !== 'no' && (tags.amenity === 'fast_food' || !!tags.brand || !!brand || delivery === 'yes')
    const place: Place = {
      id: `osm:${el.type}/${el.id}`,
      name,
      brand: tags.brand,
      category: category.id,
      categories,
      cuisines: cuisinesFor(tags),
      categoryLabel: category.label,
      emoji: category.emoji,
      lat,
      lon,
      distanceM: haversineM(origin.lat, origin.lon, lat, lon),
      address: tags['addr:street'] ? `${tags['addr:housenumber'] ?? ''} ${tags['addr:street']}`.trim() : undefined,
      openNow: isOpenAt(tags.opening_hours, now),
      hours: tags.opening_hours,
      delivery,
      doorDash: doorDashFor(tags, brand),
      quick,
      locationsNearby: 1,
      links: {
        maps: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`,
        website: httpsUrl(tags.website ?? tags['contact:website']),
      },
    }

    const key = normalize(name)
    const seen = byName.get(key)
    if (!seen) {
      byName.set(key, place)
    } else if (place.distanceM < seen.distanceM) {
      byName.set(key, { ...place, locationsNearby: seen.locationsNearby + 1 })
    } else {
      seen.locationsNearby += 1
    }
  }
  return [...byName.values()].sort((a, b) => a.distanceM - b.distanceM)
}

async function fetchJson(url: string, init?: RequestInit): Promise<{ status: number; body: any }> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, { ...init, signal: abort.signal })
    const body = res.ok ? await res.json() : null
    return { status: res.status, body }
  } finally {
    clearTimeout(timer)
  }
}

export interface OverpassOptions {
  endpoints?: string[]
  fetchFn?: typeof fetch
  timeoutMs?: number
  hedgeMs?: number
}

class AttemptError extends Error {}

/** Why one request failed, in a few plain words. Holds no part of the query. */
function reasonFor(e: unknown, timedOut: boolean, timeoutMs: number): string {
  if (e instanceof AttemptError) return e.message
  if (timedOut) return `no answer in ${Math.round(timeoutMs / 1000)} s`
  return 'network error'
}

/** One request to one server. Resolves with the elements or throws an AttemptError with the reason. */
async function attempt(
  endpoint: string,
  query: string,
  method: 'POST' | 'GET',
  fetchFn: typeof fetch,
  timeoutMs: number,
  outer: AbortSignal,
): Promise<OsmElement[]> {
  const abort = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    abort.abort()
  }, timeoutMs)
  const onOuter = () => abort.abort()
  outer.addEventListener('abort', onOuter)
  try {
    const data = 'data=' + encodeURIComponent(query)
    const res =
      method === 'POST'
        ? await fetchFn(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: data,
            signal: abort.signal,
          })
        : await fetchFn(`${endpoint}?${data}`, { signal: abort.signal })
    if (!res.ok) throw new AttemptError(`HTTP ${res.status}`)
    let body: any
    try {
      body = await res.json()
    } catch (e) {
      if (timedOut || outer.aborted) throw e
      throw new AttemptError('answer was not map data')
    }
    if (!Array.isArray(body?.elements)) throw new AttemptError('answer was not map data')
    const remark = typeof body.remark === 'string' ? body.remark.toLowerCase() : ''
    if (body.elements.length === 0 && remark.includes('error')) {
      throw new AttemptError(remark.includes('timed out') ? 'server ran out of time' : 'server could not finish the query')
    }
    return body.elements as OsmElement[]
  } catch (e) {
    throw new AttemptError(reasonFor(e, timedOut, timeoutMs))
  } finally {
    clearTimeout(timer)
    outer.removeEventListener('abort', onOuter)
  }
}

/**
 * Sends the query to the public servers and returns the first good answer. A server that fails
 * with a network error by POST is asked once more by GET. Throws LookupError('unreachable') with
 * one line per server when none answers.
 */
export function queryOverpass(query: string, options: OverpassOptions = {}): Promise<OsmElement[]> {
  const endpoints = options.endpoints ?? OVERPASS_ENDPOINTS
  const fetchFn = options.fetchFn ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init))
  const timeoutMs = options.timeoutMs ?? OVERPASS_TIMEOUT_MS
  const hedgeMs = options.hedgeMs ?? HEDGE_MS
  const stop = new AbortController()
  const details: string[] = new Array(endpoints.length).fill('')

  return new Promise<OsmElement[]>((resolve, reject) => {
    let started = 0
    let finished = 0
    let settled = false
    let hedge: ReturnType<typeof setTimeout> | undefined

    const startNext = () => {
      clearTimeout(hedge)
      if (settled || started >= endpoints.length) return
      const index = started++
      const endpoint = endpoints[index]
      const host = new URL(endpoint).host
      if (started < endpoints.length) hedge = setTimeout(startNext, hedgeMs)

      const run = async (): Promise<OsmElement[]> => {
        try {
          return await attempt(endpoint, query, 'POST', fetchFn, timeoutMs, stop.signal)
        } catch (first) {
          const why = (first as Error).message
          if (why !== 'network error' || stop.signal.aborted) throw first
          try {
            return await attempt(endpoint, query, 'GET', fetchFn, timeoutMs, stop.signal)
          } catch (second) {
            const again = (second as Error).message
            throw new AttemptError(again === why ? why : `${why}, then ${again}`)
          }
        }
      }

      run().then(
        (elements) => {
          if (settled) return
          settled = true
          clearTimeout(hedge)
          stop.abort()
          resolve(elements)
        },
        (e: Error) => {
          if (settled) return
          details[index] = `${host}: ${e.message}`
          finished++
          if (finished === endpoints.length) {
            settled = true
            reject(new LookupError('unreachable', 'The map service did not answer.', details))
          } else {
            startNext()
          }
        },
      )
    }
    startNext()
  })
}

const cache = new Map<string, OsmElement[]>()
const inFlight = new Map<string, Promise<OsmElement[]>>()

// ---- The last answers, kept on the device so the next visit does not wait for a map server ----

// v2 also keeps the tags that name DoorDash. The v1 copy lacks them and is cleared.
const PLACES_KEY = 'wheel-meal:places:v2'
const OLD_PLACES_KEYS = ['wheel-meal:places:v1']
/** An answer this new is used as it is. Places to eat do not change by the hour. */
const FRESH_MS = 24 * 3_600_000
/** An older answer is used only when no map server answers. */
const STALE_MS = 30 * 86_400_000
const KEPT_AREAS = 3
const KEPT_TAGS = [
  'name',
  'brand',
  'amenity',
  'shop',
  'cuisine',
  'delivery',
  'opening_hours',
  'website',
  'contact:website',
  'addr:housenumber',
  'addr:street',
]

interface KeptArea {
  at: number
  lat: number
  lon: number
  radius: number
  elements: OsmElement[]
}

/** Only what the app reads from each element, so the kept copy stays small. */
export function slimElements(elements: readonly OsmElement[]): OsmElement[] {
  const out: OsmElement[] = []
  for (const el of elements) {
    const lat = el.lat ?? el.center?.lat
    const lon = el.lon ?? el.center?.lon
    if (lat == null || lon == null || !el.tags) continue
    const tags: Record<string, string> = {}
    for (const key of KEPT_TAGS) if (el.tags[key] != null) tags[key] = el.tags[key]
    // Anything that names DoorDash, so the DoorDash switch reads a kept answer the same as a fresh one.
    for (const [key, value] of Object.entries(el.tags)) {
      if (/doordash/i.test(key) || /^delivery:/i.test(key) || /doordash/i.test(value)) tags[key] = value
    }
    out.push({ type: el.type, id: el.id, lat, lon, tags })
  }
  return out
}

/**
 * The kept answer that covers this point and radius, if one is new enough. A point a short walk
 * from the kept one counts as the same place, since a phone's fix moves a little each time.
 */
export function pickKept(
  areas: readonly KeptArea[],
  point: { lat: number; lon: number },
  radiusM: number,
  now: number,
  maxAgeMs: number,
): KeptArea | null {
  const slack = Math.min(250, radiusM * 0.1)
  let best: KeptArea | null = null
  for (const area of areas) {
    if (Math.round(area.radius) !== Math.round(radiusM)) continue
    if (now - area.at >= maxAgeMs || now < area.at) continue
    if (haversineM(area.lat, area.lon, point.lat, point.lon) > slack) continue
    if (!best || area.at > best.at) best = area
  }
  return best
}

function readKept(): KeptArea[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PLACES_KEY) ?? '[]') as unknown
    if (!Array.isArray(raw)) return []
    return raw.filter(
      (a): a is KeptArea =>
        !!a &&
        typeof a.at === 'number' &&
        typeof a.lat === 'number' &&
        typeof a.lon === 'number' &&
        typeof a.radius === 'number' &&
        Array.isArray(a.elements),
    )
  } catch {
    return []
  }
}

function keepArea(area: KeptArea): void {
  try {
    for (const key of OLD_PLACES_KEYS) localStorage.removeItem(key)
  } catch {
    // Storage can be off; nothing to clear then.
  }
  const others = readKept().filter(
    (a) => !(Math.round(a.radius) === Math.round(area.radius) && haversineM(a.lat, a.lon, area.lat, area.lon) <= 250),
  )
  // Newest first. If the device has no room for three areas, keep fewer.
  for (let keep = KEPT_AREAS; keep >= 1; keep--) {
    try {
      localStorage.setItem(PLACES_KEY, JSON.stringify([area, ...others].slice(0, keep)))
      return
    } catch {
      // Try again with fewer areas.
    }
  }
}

/**
 * Every place to eat within `radiusM` of the point. An answer from the last day is read from the
 * device at once. Otherwise the map servers are asked, and if none answers, an older kept answer
 * is used instead of failing.
 */
export async function fetchNearby(point: { lat: number; lon: number }, radiusM: number, now = new Date()): Promise<Place[]> {
  const key = `${point.lat.toFixed(3)},${point.lon.toFixed(3)},${Math.round(radiusM)}`
  let elements = cache.get(key)
  if (!elements) {
    const kept = readKept()
    elements = pickKept(kept, point, radiusM, now.getTime(), FRESH_MS)?.elements
    if (!elements) {
      let pending = inFlight.get(key)
      if (!pending) {
        pending = queryOverpass(buildOverpassQuery(point.lat, point.lon, radiusM))
          .then((found) => {
            const slim = slimElements(found)
            keepArea({ at: Date.now(), lat: point.lat, lon: point.lon, radius: radiusM, elements: slim })
            return slim
          })
          .finally(() => inFlight.delete(key))
        inFlight.set(key, pending)
      }
      try {
        elements = await pending
      } catch (e) {
        const old = pickKept(kept, point, radiusM, now.getTime(), STALE_MS)
        if (!old) throw e
        elements = old.elements
      }
    }
    cache.set(key, elements)
  }
  return mapElements(elements, point, now)
}

function labelFromAddress(address: Record<string, string> | undefined, zip?: string): string {
  if (!address) return zip ?? ''
  const city = address.city ?? address.town ?? address.village ?? address.hamlet ?? address.county ?? ''
  const state = (address['ISO3166-2-lvl4'] ?? '').replace(/^US-/, '') || address.state || ''
  return [[city, state].filter(Boolean).join(', '), zip].filter(Boolean).join(' ')
}

/** A US zip code to a point. Throws LookupError('not_found') when nothing matches. */
export async function geocodeZip(input: string): Promise<GeoPoint> {
  const zip = input.trim()
  if (!/^\d{5}(-\d{4})?$/.test(zip)) throw new LookupError('not_found', 'That does not look like a zip code.')
  const zip5 = zip.slice(0, 5)
  let reached = false

  try {
    const res = await fetchJson(`${ZIPPOPOTAM}/${zip5}`)
    reached = true
    const p = res.body?.places?.[0]
    if (res.status === 200 && p) {
      const lat = parseFloat(p.latitude)
      const lon = parseFloat(p.longitude)
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        return { lat, lon, label: `${p['place name']}, ${p['state abbreviation']} ${zip5}` }
      }
    }
  } catch {
    // Fall through to the second lookup.
  }

  try {
    const res = await fetchJson(
      `${NOMINATIM}/search?postalcode=${zip5}&countrycodes=us&format=jsonv2&addressdetails=1&limit=1`,
    )
    reached = true
    const hit = Array.isArray(res.body) ? res.body[0] : undefined
    if (hit) {
      const lat = parseFloat(hit.lat)
      const lon = parseFloat(hit.lon)
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        return { lat, lon, label: labelFromAddress(hit.address, zip5) || zip5 }
      }
    }
  } catch {
    // Handled below.
  }

  if (reached) throw new LookupError('not_found', 'No place found for that zip code.')
  throw new LookupError('unreachable', 'The zip code lookup did not answer.')
}

/** A label such as "Springfield, IL" for a device fix. Never throws; falls back to "Near you". */
export async function labelFor(lat: number, lon: number): Promise<string> {
  try {
    const res = await fetchJson(`${NOMINATIM}/reverse?lat=${lat}&lon=${lon}&format=jsonv2&zoom=10&addressdetails=1`)
    return labelFromAddress(res.body?.address) || 'Near you'
  } catch {
    return 'Near you'
  }
}
