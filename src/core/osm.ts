// Finds fast food near a point from OpenStreetMap, straight from the browser. No server, no key.

import { CUISINES, categoryById } from './foodbook'
import { isOpenAt } from './hours'
import { brandFor, normalize } from './text'
import type { Delivery, GeoPoint, Place } from './types'

export const OVERPASS_ENDPOINTS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
]
const NOMINATIM = 'https://nominatim.openstreetmap.org'
const ZIPPOPOTAM = 'https://api.zippopotam.us/us'
const TIMEOUT_MS = 25_000

export type LookupErrorKind = 'unreachable' | 'not_found'

export class LookupError extends Error {
  constructor(public kind: LookupErrorKind, message: string) {
    super(message)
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

export function buildOverpassQuery(lat: number, lon: number, radiusM: number): string {
  const around = `(around:${Math.round(radiusM)},${lat.toFixed(5)},${lon.toFixed(5)})`
  return [
    '[out:json][timeout:25];',
    '(',
    `  nwr["amenity"="fast_food"]${around};`,
    `  nwr["amenity"="restaurant"]["delivery"~"^(yes|only)$"]${around};`,
    `  nwr["amenity"~"^(cafe|ice_cream)$"]["brand"]${around};`,
    ');',
    'out center tags;',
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
  if (tags.amenity === 'ice_cream') return ['dessert']
  if (tags.amenity === 'cafe') return ['coffee']
  return ['other']
}

function httpsUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  const url = raw.trim()
  if (/^https?:\/\//i.test(url)) return url
  if (/^[\w-]+(\.[\w-]+)+/.test(url)) return `https://${url}`
  return undefined
}

/** Turns Overpass elements into places: one per name (the nearest), sorted nearest first. */
export function mapElements(elements: readonly OsmElement[], origin: { lat: number; lon: number }, now: Date): Place[] {
  const byName = new Map<string, Place>()
  for (const el of elements) {
    const tags = el.tags ?? {}
    const name = (tags.name ?? tags.brand ?? '').trim()
    const lat = el.lat ?? el.center?.lat
    const lon = el.lon ?? el.center?.lon
    if (!name || lat == null || lon == null) continue
    if (tags.delivery === 'no') continue

    const brand = brandFor(tags.brand, tags.name)
    const categories = categoriesFor(tags)
    const category = categoryById(categories[0])
    const delivery: Delivery =
      tags.delivery === 'yes' || tags.delivery === 'only' ? 'yes' : brand?.delivers ? 'likely' : 'unknown'
    const q = encodeURIComponent(name)
    const place: Place = {
      id: `osm:${el.type}/${el.id}`,
      name,
      brand: tags.brand,
      category: category.id,
      categories,
      categoryLabel: category.label,
      emoji: category.emoji,
      lat,
      lon,
      distanceM: haversineM(origin.lat, origin.lon, lat, lon),
      address: tags['addr:street'] ? `${tags['addr:housenumber'] ?? ''} ${tags['addr:street']}`.trim() : undefined,
      openNow: isOpenAt(tags.opening_hours, now),
      hours: tags.opening_hours,
      delivery,
      locationsNearby: 1,
      links: {
        doordash: `https://www.doordash.com/search/store/${q}/`,
        ubereats: `https://www.ubereats.com/search?q=${q}`,
        grubhub: `https://www.grubhub.com/search?queryText=${q}`,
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

const cache = new Map<string, OsmElement[]>()

/** Every fast food place within `radiusM` of the point, unfiltered. Cached for the session. */
export async function fetchNearby(point: { lat: number; lon: number }, radiusM: number, now = new Date()): Promise<Place[]> {
  const key = `${point.lat.toFixed(3)},${point.lon.toFixed(3)},${Math.round(radiusM)}`
  let elements = cache.get(key)
  if (!elements) {
    const body = 'data=' + encodeURIComponent(buildOverpassQuery(point.lat, point.lon, radiusM))
    for (const endpoint of OVERPASS_ENDPOINTS) {
      try {
        const res = await fetchJson(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body,
        })
        if (res.status === 200 && Array.isArray(res.body?.elements)) {
          elements = res.body.elements as OsmElement[]
          break
        }
      } catch {
        // Try the next endpoint.
      }
    }
    if (!elements) throw new LookupError('unreachable', 'The map service did not answer.')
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
