import { describe, expect, it } from 'vitest'
import { parseSiteConfig } from './config'
import { applyFilter } from './filter'
import { formatDistance } from './format'
import { isOpenAt } from './hours'
import { doorDashPage, onDoorDash, buildOverpassQuery, LookupError, mapElements, OVERPASS_ENDPOINTS, queryOverpass, type OsmElement } from './osm'
import { parseQuery } from './parser'
import { newestVideosUrl, REVIEWERS, reviewSearchUrl } from './reviews'
import { buildSearchUrl, parseSearch, playerUrl } from './youtube'
import { containsTerm, normalize } from './text'
import { WHEEL_MAX, wheelCount } from './storage'
import { indexAtPointer, pickWinner, QUICK_WEIGHT, sample, sampleWeighted, targetRotation, ticksCrossed } from './wheel'

const ids = (q: string, drop: string[] = []) => parseQuery(q, drop).chips.map((c) => c.id)

describe('text', () => {
  it('normalises names', () => {
    expect(normalize("McDonald's")).toBe('mcdonalds')
    expect(normalize('Chick-fil-A')).toBe('chick fil a')
    expect(normalize('Café Rio  Mexican Grill')).toBe('cafe rio mexican grill')
  })
  it('matches terms on whole words with an optional s', () => {
    expect(containsTerm('mcdonalds', 'mcdonald')).toBe(true)
    expect(containsTerm('the sonic drive in', 'sonic')).toBe(true)
    expect(containsTerm('supersonic burgers', 'sonic')).toBe(false)
    expect(containsTerm('taste a wok', 'a w')).toBe(false)
    expect(containsTerm('a w restaurant', 'a w')).toBe(true)
  })
})

describe('parser', () => {
  it('reads includes and excludes', () => {
    expect(ids('chicken or tacos, no pizza')).toEqual([
      'include_category:chicken', 'include_category:mexican', 'exclude_category:pizza',
    ])
  })
  it('reads brands, with their nicknames', () => {
    const p = parseQuery("no mcdonalds but i want taco bell or canes")
    expect(p.filter.excludeTerms).toEqual(['mcdonald'])
    expect(p.filter.includeTerms).toEqual(['taco bell', 'raising cane'])
    expect(p.chips.map((c) => c.label)).toEqual(['Taco Bell', "Raising Cane's", "Not McDonald's"])
  })
  it('handles "anything but" and "sick of"', () => {
    expect(ids('anything but pizza')).toEqual(['exclude_category:pizza'])
    expect(ids("I'm sick of burgers and fries")).toContain('exclude_category:burger')
    expect(ids('tacos but not taco bell')).toEqual(['include_category:mexican', 'exclude_term:taco bell'])
  })
  it('reads distance, open now and delivery', () => {
    const p = parseQuery('something sweet within 2 miles that delivers, open now')
    expect(p.filter.includeCategories).toEqual(['dessert'])
    expect(p.filter.maxDistanceM).toBeCloseTo(3218.688, 2)
    expect(p.filter.openNow).toBe(true)
    expect(p.filter.deliveryOnly).toBe(true)
    expect(p.chips.map((c) => c.label)).toEqual(['Dessert', 'Within 2 mi', 'Open now', 'Delivery only'])
    expect(p.unmatched).toEqual([])
  })
  it('reads km, decimals and number words', () => {
    expect(parseQuery('pizza under 1.5 km').chips.map((c) => c.label)).toEqual(['Pizza', 'Within 1.5 km'])
    expect(parseQuery('burgers within a mile').filter.maxDistanceM).toBeCloseTo(1609.344, 2)
    expect(parseQuery('half a mile').filter.maxDistanceM).toBeCloseTo(804.672, 2)
  })
  it('lets exclusion win and reports what it did not understand', () => {
    const p = parseQuery('pizza, no pizza, zorblax')
    expect(p.filter.includeCategories).toEqual([])
    expect(p.filter.excludeCategories).toEqual(['pizza'])
    expect(p.unmatched).toEqual(['zorblax'])
  })
  it('drops removed chips', () => {
    expect(ids('chicken, no pizza, open now', ['exclude_category:pizza', 'open_now'])).toEqual(['include_category:chicken'])
  })
  it('gives an empty filter for empty or filler text', () => {
    expect(parseQuery('').chips).toEqual([])
    expect(parseQuery('I want some food please').chips).toEqual([])
    expect(parseQuery('I want some food please').unmatched).toEqual([])
  })
  it('expands vibe words', () => {
    expect(parseQuery('spicy').filter.includeCategories).toEqual(['mexican', 'chicken', 'indian', 'asian'])
  })
})

describe('hours', () => {
  const at = (iso: string) => new Date(iso) // local time, no zone suffix
  it('reads 24/7 and simple ranges', () => {
    expect(isOpenAt('24/7', at('2026-12-14T03:00'))).toBe(true)
    expect(isOpenAt('Mo-Fr 09:00-17:00', at('2026-12-14T10:00'))).toBe(true) // Monday
    expect(isOpenAt('Mo-Fr 09:00-17:00', at('2026-12-14T18:00'))).toBe(false)
    expect(isOpenAt('Mo-Fr 09:00-17:00', at('2026-12-13T10:00'))).toBe(false) // Sunday
  })
  it('reads lists, several ranges and overrides', () => {
    const spec = 'Mo-Th 10:30-22:00; Fr,Sa 10:30-23:00; Su 11:00-14:00,16:00-21:00'
    expect(isOpenAt(spec, at('2026-12-18T22:30'))).toBe(true) // Friday
    expect(isOpenAt(spec, at('2026-12-17T22:30'))).toBe(false) // Thursday
    expect(isOpenAt(spec, at('2026-12-13T15:00'))).toBe(false) // Sunday gap
    expect(isOpenAt('Mo-Su 10:00-22:00; Tu off', at('2026-12-15T12:00'))).toBe(false) // Tuesday
  })
  it('handles hours past midnight', () => {
    expect(isOpenAt('Fr-Sa 18:00-02:00', at('2026-12-13T01:00'))).toBe(true) // Sunday 1am, from Saturday
    expect(isOpenAt('Fr-Sa 18:00-02:00', at('2026-12-13T03:00'))).toBe(false)
    expect(isOpenAt('10:00-24:00', at('2026-12-13T23:59'))).toBe(true)
    expect(isOpenAt('Sa-Mo 08:00-12:00', at('2026-12-13T09:00'))).toBe(true) // wraps the week
  })
  it('says unknown rather than guess', () => {
    expect(isOpenAt(undefined, at('2026-12-13T12:00'))).toBeNull()
    expect(isOpenAt('sunrise-sunset', at('2026-12-13T12:00'))).toBeNull()
    expect(isOpenAt('Mo-Fr 09:00-17:00; Dec 25 off', at('2026-12-14T10:00'))).toBeNull()
    expect(isOpenAt('Mo-Fr 09:00+', at('2026-12-14T10:00'))).toBeNull()
  })
  it('ignores public holiday rules', () => {
    expect(isOpenAt('Mo-Su 08:00-20:00; PH off', at('2026-12-14T10:00'))).toBe(true)
  })
})

const ORIGIN = { lat: 39.1638, lon: -89.7674 }
const ELEMENTS: OsmElement[] = [
  { type: 'node', id: 1, lat: 39.17, lon: -89.767, tags: { amenity: 'fast_food', name: "McDonald's", brand: "McDonald's", cuisine: 'burger', opening_hours: '24/7' } },
  { type: 'node', id: 2, lat: 39.2, lon: -89.76, tags: { amenity: 'fast_food', name: "McDonald's", brand: "McDonald's" } },
  { type: 'way', id: 3, center: { lat: 39.165, lon: -89.77 }, tags: { amenity: 'restaurant', name: 'Thai Garden', cuisine: 'thai;sushi', delivery: 'yes', 'addr:housenumber': '12', 'addr:street': 'Main St', website: 'thaigarden.example' } },
  { type: 'node', id: 4, lat: 39.16, lon: -89.76, tags: { amenity: 'fast_food', name: 'Local Dogs', cuisine: 'hot_dog', delivery: 'no' } },
  { type: 'node', id: 5, lat: 39.16, lon: -89.76, tags: { amenity: 'fast_food', cuisine: 'pizza' } },
  { type: 'node', id: 6, lat: 39.161, lon: -89.765, tags: { amenity: 'cafe', name: 'Dutch Bros Coffee', brand: 'Dutch Bros' } },
  { type: 'node', id: 7, lat: 39.162, lon: -89.766, tags: { amenity: 'fast_food', name: 'Mystery Shack' } },
]

describe('map lookup', () => {
  const places = mapElements(ELEMENTS, ORIGIN, new Date('2026-12-13T12:00'))
  it('builds the query', () => {
    const q = buildOverpassQuery(39.1638, -89.7674, 4828)
    expect(q).toContain('nwr["amenity"~"^(fast_food|restaurant|cafe|ice_cream)$"](around:4828,39.16380,-89.76740);')
    expect(q).toContain('nwr["shop"~"^(bakery|pastry|ice_cream)$"](around:4828,39.16380,-89.76740);')
    expect(q).not.toContain('delivery')
    expect(q).toContain('out center tags;')
  })
  it('maps, drops only the nameless and de-duplicates', () => {
    expect(places.map((p) => p.name).sort()).toEqual(['Dutch Bros Coffee', 'Local Dogs', "McDonald's", 'Mystery Shack', 'Thai Garden'])
    expect(places.map((p) => p.distanceM)).toEqual([...places.map((p) => p.distanceM)].sort((a, b) => a - b))
    expect(places.find((p) => p.name === 'Local Dogs')!.delivery).toBe('no')
    const mc = places.find((p) => p.name === "McDonald's")!
    expect(mc.id).toBe('osm:node/1')
    expect(mc.locationsNearby).toBe(2)
    expect(mc.category).toBe('burger')
    expect(mc.delivery).toBe('likely')
    expect(mc.openNow).toBe(true)
    expect(mc.links.doordash).toBe("https://www.doordash.com/search/store/McDonald's/")
  })
  it('reads tags', () => {
    const thai = places.find((p) => p.name === 'Thai Garden')!
    expect(thai.categories).toEqual(['asian', 'sushi'])
    expect(thai.delivery).toBe('yes')
    expect(thai.address).toBe('12 Main St')
    expect(thai.links.website).toBe('https://thaigarden.example')
    expect(Object.keys(thai.links).sort()).toEqual(['doordash', 'maps', 'website'])
    expect(places.find((p) => p.name === 'Dutch Bros Coffee')!.category).toBe('coffee')
    expect(places.find((p) => p.name === 'Mystery Shack')!.category).toBe('other')
  })
  it('applies a filter', () => {
    const names = (q: string) => applyFilter(places, parseQuery(q).filter).map((p) => p.name)
    expect(names('burgers')).toEqual(["McDonald's"])
    expect(names('no mcdonalds').sort()).toEqual(['Dutch Bros Coffee', 'Local Dogs', 'Mystery Shack', 'Thai Garden'])
    expect(names('sushi or coffee')).toEqual(['Thai Garden', 'Dutch Bros Coffee'])
    expect(names('delivers')).toEqual(['Thai Garden', "McDonald's"])
    expect(names('within 0.3 miles')).not.toContain("McDonald's")
    expect(names('')).toHaveLength(5)
  })
  it('keeps ordinary restaurants, local cafes and bakeries that have no delivery tag', () => {
    const more = mapElements(
      [
        { type: 'node', id: 20, lat: 39.164, lon: -89.767, tags: { amenity: 'restaurant', name: 'Pizza Works', brand: 'Pizza Works', cuisine: 'pizza' } },
        { type: 'way', id: 21, center: { lat: 39.165, lon: -89.767 }, tags: { amenity: 'restaurant', name: 'Taqueria Sample', cuisine: 'mexican' } },
        { type: 'node', id: 22, lat: 39.166, lon: -89.767, tags: { amenity: 'cafe', name: 'Corner Coffee' } },
        { type: 'node', id: 23, lat: 39.167, lon: -89.767, tags: { shop: 'bakery', name: 'Main Street Donuts' } },
        { type: 'node', id: 24, lat: 39.168, lon: -89.767, tags: { amenity: 'fast_food', name: 'Local Dogs', delivery: 'no' } },
      ],
      ORIGIN,
      new Date('2026-12-13T12:00'),
    )
    expect(more.map((p) => p.name)).toEqual(['Pizza Works', 'Taqueria Sample', 'Corner Coffee', 'Main Street Donuts', 'Local Dogs'])
    expect(more.map((p) => p.category)).toEqual(['pizza', 'mexican', 'coffee', 'breakfast', 'other'])
    expect(more.map((p) => p.delivery)).toEqual(['unknown', 'unknown', 'unknown', 'unknown', 'no'])
    // Chains and fast food count as quick; a sit-down place or one tagged as not delivering does not.
    expect(more.map((p) => p.quick)).toEqual([true, false, false, false, false])
  })
  it('keeps the wheel to places with a sign of being on DoorDash', () => {
    const mixed = mapElements(
      [
        { type: 'node', id: 30, lat: 39.164, lon: -89.767, tags: { amenity: 'restaurant', name: 'Pizza Works', brand: 'Pizza Works' } },
        { type: 'node', id: 31, lat: 39.165, lon: -89.767, tags: { amenity: 'restaurant', name: 'Taqueria Sample', cuisine: 'mexican' } },
        { type: 'node', id: 32, lat: 39.166, lon: -89.767, tags: { amenity: 'restaurant', name: 'Noodle Bar', website: 'https://www.doordash.com/store/noodle-bar-123/' } },
        { type: 'node', id: 33, lat: 39.167, lon: -89.767, tags: { amenity: 'restaurant', name: 'Curry House', 'delivery:partner': 'DoorDash;Other' } },
        { type: 'node', id: 34, lat: 39.168, lon: -89.767, tags: { amenity: 'fast_food', name: "McDonald's", brand: "McDonald's", delivery: 'no' } },
        { type: 'node', id: 35, lat: 39.169, lon: -89.767, tags: { amenity: 'fast_food', name: 'Local Dogs', delivery: 'no' } },
        { type: 'node', id: 36, lat: 39.17, lon: -89.767, tags: { amenity: 'restaurant', name: 'Fake Out', website: 'https://doordash.com.example.org/store/1' } },
        { type: 'node', id: 37, lat: 39.171, lon: -89.767, tags: { amenity: 'cafe', name: 'Thai Garden', delivery: 'yes' } },
      ],
      ORIGIN,
      new Date('2026-12-13T12:00'),
    )
    expect(mixed.map((p) => p.doorDash)).toEqual(['likely', 'unknown', 'listed', 'listed', 'likely', 'unknown', 'unknown', 'likely'])
    expect(onDoorDash(mixed).map((p) => p.name)).toEqual(['Pizza Works', 'Noodle Bar', 'Curry House', "McDonald's", 'Thai Garden'])
    // A DoorDash page from the map is used as the link; otherwise the link is a DoorDash search.
    expect(mixed[2].links.doordash).toBe('https://www.doordash.com/store/noodle-bar-123/')
    expect(mixed[6].links.doordash).toBe('https://www.doordash.com/search/store/Fake%20Out/')
    expect(doorDashPage({ website: 'doordash.com/store/x' })).toBe('https://doordash.com/store/x')
    expect(doorDashPage({ website: 'https://example.org/?to=doordash.com' })).toBeUndefined()
  })
})

describe('wheel', () => {
  const rng = (seed: number) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  it('always lands on the winner it picked', () => {
    const r = rng(7)
    let rotation = 0
    for (let trial = 0; trial < 2000; trial++) {
      const count = 1 + Math.floor(r() * 12)
      const winner = pickWinner(count, r)
      const turns = 1 + Math.floor(r() * 8)
      const target = targetRotation(rotation, winner, count, turns, r)
      expect(target - rotation).toBeGreaterThanOrEqual(360 * turns)
      expect(target - rotation).toBeLessThan(360 * (turns + 1))
      expect(indexAtPointer(target, count)).toBe(winner)
      rotation = target
    }
  })
  it('samples without repeats', () => {
    const s = sample([1, 2, 3, 4, 5, 6, 7, 8], 5, rng(3))
    expect(new Set(s).size).toBe(5)
    expect(sample([1, 2], 10, rng(3))).toHaveLength(2)
  })
  it('deals quick places more often, and still deals every place', () => {
    const items = Array.from({ length: 40 }, (_, i) => ({ id: i, quick: i < 10 }))
    const r = rng(11)
    let quick = 0
    const seen = new Set<number>()
    for (let trial = 0; trial < 400; trial++) {
      const dealt = sampleWeighted(items, 10, (it) => (it.quick ? QUICK_WEIGHT : 1), r)
      expect(new Set(dealt).size).toBe(10)
      for (const it of dealt) {
        seen.add(it.id)
        if (it.quick) quick++
      }
    }
    // Ten quick places among forty: a plain deal gives 2.5 of 10, the weighted deal clearly more.
    expect(quick / 400).toBeGreaterThan(4)
    expect(quick / 400).toBeLessThan(7.5)
    expect(seen.size).toBe(40)
    expect(sampleWeighted(items, 500, () => 1, r)).toHaveLength(40)
  })
  it('reads the wheel size, where 0 means all', () => {
    expect(wheelCount(10)).toBe(10)
    expect(wheelCount(0)).toBe(WHEEL_MAX)
    expect(wheelCount(1)).toBe(2)
    expect(wheelCount(9999)).toBe(WHEEL_MAX)
  })
  it('counts ticks', () => {
    expect(ticksCrossed(0, 360, 8)).toBe(8)
    expect(ticksCrossed(10, 40, 8)).toBe(0)
    expect(ticksCrossed(40, 50, 8)).toBe(1)
  })
  it('formats distance', () => {
    expect(formatDistance(1287)).toBe('0.8 mi')
    expect(formatDistance(100)).toBe('330 ft')
    expect(formatDistance(20000)).toBe('12 mi')
  })
  it('builds review links', () => {
    expect(reviewSearchUrl(REVIEWERS.reviewbrah, "Wendy's ")).toBe('https://www.youtube.com/@TheReportOfTheWeek/search?query=Wendy\'s')
    expect(reviewSearchUrl(REVIEWERS.wayne, 'Mom & Pop Diner')).toBe('https://www.youtube.com/@DangItsWayne/search?query=Mom%20%26%20Pop%20Diner')
    expect(newestVideosUrl(REVIEWERS.wayne)).toBe('https://www.youtube.com/@DangItsWayne/videos')
  })
  it('asks YouTube for one video about a place on the right channel', () => {
    const url = new URL(buildSearchUrl(REVIEWERS.wayne.channelId, ' Taco Bell ', ' abc '))
    expect(url.origin + url.pathname).toBe('https://www.googleapis.com/youtube/v3/search')
    expect(url.searchParams.get('channelId')).toBe('UC6h9CDGqxtBCVm3q6dqF9XA')
    expect(url.searchParams.get('q')).toBe('Taco Bell')
    expect(url.searchParams.get('type')).toBe('video')
    expect(url.searchParams.get('maxResults')).toBe('1')
    expect(url.searchParams.get('key')).toBe('abc')
    expect(REVIEWERS.reviewbrah.channelId).toBe('UCeR0n8d3ShTn_yrMhpwyE1Q')
  })
  it('reads the search answer', () => {
    const body = { items: [{ id: { videoId: 'bad' } }, { id: { videoId: 'abcDEF_-123' }, snippet: { title: 'Wendy&#39;s &amp; Fries' } }] }
    expect(parseSearch(body)).toEqual({ id: 'abcDEF_-123', title: "Wendy's & Fries" })
    expect(parseSearch({ items: [] })).toBeNull()
    expect(parseSearch({ error: { code: 403 } })).toBeNull()
    expect(playerUrl('abcDEF_-123')).toBe('https://www.youtube-nocookie.com/embed/abcDEF_-123')
  })
})

describe('map lookup across servers', () => {
  const servers = ['https://one.example/api/interpreter', 'https://two.example/api/interpreter', 'https://three.example/api/interpreter']
  const answer = (status: number, body?: unknown) =>
    ({ ok: status >= 200 && status < 300, status, json: async () => { if (body === undefined) throw new Error('not json'); return body } }) as Response
  const hostOf = (input: RequestInfo | URL) => new URL(String(input)).host

  it('lists three servers, all https interpreters', () => {
    expect(OVERPASS_ENDPOINTS.length).toBe(3)
    for (const e of OVERPASS_ENDPOINTS) expect(e).toMatch(/^https:\/\/[a-z.-]+\/api(-na)?\/interpreter$/)
  })

  it('moves to the next server when one fails, and returns the first good answer', async () => {
    const asked: string[] = []
    const fetchFn = (async (input: RequestInfo | URL) => {
      asked.push(hostOf(input))
      return hostOf(input) === 'one.example' ? answer(504) : answer(200, { elements: [{ type: 'node', id: 9 }] })
    }) as typeof fetch
    const got = await queryOverpass('q', { endpoints: servers, fetchFn, hedgeMs: 5000, timeoutMs: 5000 })
    expect(got).toEqual([{ type: 'node', id: 9 }])
    expect(asked).toEqual(['one.example', 'two.example'])
  })

  it('starts the next server when the first is slow', async () => {
    const fetchFn = ((input: RequestInfo | URL, init?: RequestInit) =>
      hostOf(input) === 'one.example'
        ? new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('stopped', 'AbortError'))))
        : Promise.resolve(answer(200, { elements: [] }))) as typeof fetch
    const got = await queryOverpass('q', { endpoints: servers, fetchFn, hedgeMs: 20, timeoutMs: 5000 })
    expect(got).toEqual([])
  })

  it('reports a reason for every server when none answers, with no part of the query', async () => {
    const methods: string[] = []
    const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
      methods.push(`${hostOf(input)} ${init?.method ?? 'GET'}`)
      if (hostOf(input) === 'one.example') return answer(429)
      if (hostOf(input) === 'two.example') throw new TypeError('Failed to fetch')
      return answer(200, { elements: [], remark: 'runtime error: Query timed out in "query" at line 3 after 21 seconds.' })
    }) as typeof fetch
    const err = await queryOverpass('SECRETQUERY 39.1,-89.7', { endpoints: servers, fetchFn, hedgeMs: 5000, timeoutMs: 5000 }).catch((e) => e)
    expect(err).toBeInstanceOf(LookupError)
    expect(err.details).toEqual(['one.example: HTTP 429', 'two.example: network error', 'three.example: server ran out of time'])
    expect(methods).toEqual(['one.example POST', 'two.example POST', 'two.example GET', 'three.example POST'])
    expect(err.details.join(' ')).not.toMatch(/SECRETQUERY|39\.1/)
  })

  it('reports a server that never answers as a timeout', async () => {
    const fetchFn = ((_: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('stopped', 'AbortError'))))) as typeof fetch
    const err = await queryOverpass('q', { endpoints: servers.slice(0, 1), fetchFn, hedgeMs: 10, timeoutMs: 1000 }).catch((e) => e)
    expect(err.details).toEqual(['one.example: no answer in 1 s'])
  })

  it('rejects an answer that is not map data', async () => {
    const fetchFn = (async () => answer(200)) as typeof fetch
    const err = await queryOverpass('q', { endpoints: servers.slice(0, 1), fetchFn }).catch((e) => e)
    expect(err.details).toEqual(['one.example: answer was not map data'])
  })
})

describe('site settings file', () => {
  it('takes a plausible key and nothing else', () => {
    expect(parseSiteConfig({ youtubeKey: '  ABCDEFGHIJKLMNOPQRSTUVWXYZ_abc-123  ' }).youtubeKey).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ_abc-123')
    expect(parseSiteConfig({ note: 'x', youtubeKey: '' }).youtubeKey).toBe('')
    expect(parseSiteConfig({ youtubeKey: 'short' }).youtubeKey).toBe('')
    expect(parseSiteConfig({ youtubeKey: 'has spaces in the middle of the key value' }).youtubeKey).toBe('')
    expect(parseSiteConfig({ youtubeKey: 42 }).youtubeKey).toBe('')
    expect(parseSiteConfig(null).youtubeKey).toBe('')
    expect(parseSiteConfig('text').youtubeKey).toBe('')
  })
})
