import { describe, expect, it } from 'vitest'
import { parseSiteConfig } from './config'
import { applyFilter, filterNotes, servesCuisine } from './filter'
import { formatDistance } from './format'
import { isOpenAt } from './hours'
import { buildOverpassQuery, LookupError, mapElements, onDoorDash, OVERPASS_ENDPOINTS, pickKept, queryOverpass, slimElements, type OsmElement } from './osm'
import { nearbyWords, parseQuery } from './parser'
import { boardFor, dealBoard, dropPath, PLINKO_SLOTS, slotLines, slotOfColumn } from './plinko'
import { THEMES } from './types'
import { karaSvg, OUTFITS, type OutfitId } from '../kara/kara'
import { newestVideosUrl, REVIEWERS, reviewerLine, reviewSearchUrl } from './reviews'
import { buildDetailsUrl, buildUploadsUrl, choosePlayable, durationSeconds, parseDetails, parseUploads, playerUrl, reviewsOf, reviewTerms, uploadsPlaylistId, watchChannel, type ChannelState, type ChannelVideo } from './youtube'
import { containsTerm, normalize } from './text'
import { DEFAULT_SETTINGS, loadSettings, WHEEL_MAX, wheelCount } from './storage'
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
    for (const kind of ['fast_food', 'restaurant', 'cafe', 'ice_cream']) {
      expect(q).toContain(`nwr["amenity"="${kind}"](around:4828,39.16380,-89.76740);`)
    }
    for (const kind of ['bakery', 'pastry', 'ice_cream']) {
      expect(q).toContain(`nwr["shop"="${kind}"](around:4828,39.16380,-89.76740);`)
    }
    expect(q).not.toContain('delivery')
    expect(q).not.toContain('~')
    expect(q).toContain('out center tags qt;')
  })
  it('keeps a small copy of an answer that maps to the same places', () => {
    const slim = slimElements(ELEMENTS)
    expect(mapElements(slim, ORIGIN, new Date('2026-12-13T12:00'))).toEqual(places)
    expect(slim.every((el) => el.center === undefined)).toBe(true)
    expect(JSON.stringify(slim).length).toBeLessThanOrEqual(JSON.stringify(ELEMENTS).length)
  })
  it('reuses a kept answer only for the same area, radius and day', () => {
    const hour = 3_600_000
    const now = 1_800_000_000_000
    const area = { at: now - 2 * hour, lat: 39.1638, lon: -89.7674, radius: 4828, elements: [] }
    const day = 24 * hour
    expect(pickKept([area], { lat: 39.1638, lon: -89.7674 }, 4828, now, day)).toBe(area)
    // A fix that moved by a street still counts as the same place.
    expect(pickKept([area], { lat: 39.1648, lon: -89.7674 }, 4828, now, day)).toBe(area)
    expect(pickKept([area], { lat: 39.1838, lon: -89.7674 }, 4828, now, day)).toBeNull()
    expect(pickKept([area], { lat: 39.1638, lon: -89.7674 }, 1609, now, day)).toBeNull()
    expect(pickKept([area], { lat: 39.1638, lon: -89.7674 }, 4828, now + 30 * hour, day)).toBeNull()
    expect(pickKept([area], { lat: 39.1638, lon: -89.7674 }, 4828, now + 30 * hour, 30 * day)).toBe(area)
    const newer = { ...area, at: now - hour }
    expect(pickKept([area, newer], { lat: 39.1638, lon: -89.7674 }, 4828, now, day)).toBe(newer)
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
  })
  it('reads tags', () => {
    const thai = places.find((p) => p.name === 'Thai Garden')!
    expect(thai.categories).toEqual(['asian', 'sushi'])
    expect(thai.delivery).toBe('yes')
    expect(thai.address).toBe('12 Main St')
    expect(thai.links.website).toBe('https://thaigarden.example')
    expect(Object.keys(thai.links).sort()).toEqual(['maps', 'website'])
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
  it('reads the channel\'s own list of uploads, a page at a time', () => {
    const url = new URL(buildUploadsUrl(REVIEWERS.wayne.channelId, ' abc ', 'NEXT'))
    expect(url.origin + url.pathname).toBe('https://www.googleapis.com/youtube/v3/playlistItems')
    expect(url.searchParams.get('playlistId')).toBe('UU6h9CDGqxtBCVm3q6dqF9XA')
    expect(url.searchParams.get('maxResults')).toBe('50')
    expect(url.searchParams.get('pageToken')).toBe('NEXT')
    expect(url.searchParams.get('key')).toBe('abc')
    expect(new URL(buildUploadsUrl(REVIEWERS.reviewbrah.channelId, 'abc')).searchParams.has('pageToken')).toBe(false)
    expect(uploadsPlaylistId(REVIEWERS.reviewbrah.channelId)).toBe('UUeR0n8d3ShTn_yrMhpwyE1Q')
    const page = {
      nextPageToken: 'P2',
      items: [
        { snippet: { title: 'bad id', resourceId: { videoId: 'bad' } } },
        { snippet: { title: " Wendy's & Fries ", resourceId: { videoId: 'abcDEF_-123' } } },
        { snippet: { title: '', resourceId: { videoId: 'abcDEF_-124' } } },
      ],
    }
    expect(parseUploads(page)).toEqual({ videos: [{ id: 'abcDEF_-123', title: "Wendy's & Fries" }], next: 'P2' })
    expect(parseUploads({ items: [] })).toEqual({ videos: [], next: null })
    expect(parseUploads({ error: { code: 403 } })).toEqual({ videos: [], next: null })
    expect(playerUrl('abcDEF_-123')).toBe('https://www.youtube-nocookie.com/embed/abcDEF_-123')
  })
  it('never matches a video to a place its title does not name', () => {
    const titles = [
      'Domino\'s NEW "Domino" Review!',
      'Wienerschnitzel Is UNDERRATED 🔥',
      'Taco Bell Cantina Chicken Menu Review',
      'Trying Every Taco Bell Value Item',
      'Warehouse Pie Slice Review',
      'The Spiciest Jalapeno Burger',
      'Pizza Pals Garlic Chicken Pizza Review',
      'Springfield Food Tour',
      "Carl's Jr. Vs Hardee's",
    ]
    const videos: ChannelVideo[] = titles.map((title, i) => ({ id: 'video' + String(i).padStart(6, '0'), title, norm: normalize(title) }))
    const of = (name: string, brand?: string) => reviewsOf(videos, name, brand).map((v) => v.title)
    // Names made only of common words have no video, so they get none.
    expect(of('The Pie Slice')).toEqual([])
    expect(of('Hot Noodles')).toEqual([])
    // Names made of common words, one-word names and branch numbers show nothing either.
    expect(of('Golden Wok')).toEqual([])
    expect(of('Peppers 2')).toEqual([])
    expect(of('Springfield')).toEqual([])
    expect(of('Brewbarn')).toEqual([])
    expect(of("Mom & Pop's Diner")).toEqual([])
    // A chain is matched by its own name, and a title that says "review" comes first.
    expect(of("Domino's")).toEqual(['Domino\'s NEW "Domino" Review!'])
    expect(of("Domino's Pizza", "Domino's")).toEqual(['Domino\'s NEW "Domino" Review!'])
    expect(of('Wienerschnitzel')).toEqual(['Wienerschnitzel Is UNDERRATED 🔥'])
    expect(of('Taco Bell')).toEqual(['Taco Bell Cantina Chicken Menu Review', 'Trying Every Taco Bell Value Item'])
    expect(of("Carl's Jr.")).toEqual(["Carl's Jr. Vs Hardee's"])
    expect(of("Hardee's")).toEqual(["Carl's Jr. Vs Hardee's"])
    expect(of('Del Taco')).toEqual([])
    // A place the app does not know as a chain needs its whole name in the title.
    expect(of('Pizza Pals')).toEqual(['Pizza Pals Garlic Chicken Pizza Review'])
    expect(of('Pizza Pal')).toEqual(['Pizza Pals Garlic Chicken Pizza Review'])
    expect(of('Pizza Palace')).toEqual([])
    expect(reviewTerms('The Pie Slice')).toEqual([])
    expect(reviewTerms('Chili\'s Grill & Bar', "Chili's")).toEqual(['chilis'])
    expect(reviewTerms('Taco Bell #2')).toEqual(['taco bell'])
    // The map's name for a chain can be longer than the name people use, so the place's own name counts too.
    expect(reviewTerms('Sample Steaks', 'Sample Steaks Neighborhood Grill & Bar')).toEqual(['sample steaks neighborhood', 'sample steaks'])
    expect(reviewTerms('Brewbarn', 'Brewbarn Roasting Company')).toEqual(['brewbarn roasting', 'brewbarn'])
    expect(reviewTerms('Brewbarn')).toEqual([])
    expect(reviewTerms('Tacos', 'Tacos')).toEqual([])
    expect(reviewTerms('Harbor Street Tacos Restaurant')).toEqual(['harbor street tacos'])
  })
  it('plays only a video that other sites may play, and a full-length one first', () => {
    const body = {
      items: [
        { id: 'a', status: { embeddable: true, privacyStatus: 'public' }, contentDetails: { duration: 'PT45S' } },
        { id: 'b', status: { embeddable: false, privacyStatus: 'public' }, contentDetails: { duration: 'PT12M3S' } },
        { id: 'c', status: { embeddable: true, privacyStatus: 'public' }, contentDetails: { duration: 'PT1H2M3S' } },
        { id: 'd', status: { embeddable: true, privacyStatus: 'private' }, contentDetails: { duration: 'PT9M' } },
      ],
    }
    const details = parseDetails(body)
    expect(details.a).toEqual({ playable: true, seconds: 45 })
    expect(details.b).toEqual({ playable: false, seconds: 723 })
    expect(details.c).toEqual({ playable: true, seconds: 3723 })
    expect(durationSeconds('nonsense')).toBe(0)
    const v = (id: string) => ({ id, title: id })
    expect(choosePlayable([v('a'), v('b'), v('c'), v('d')], details)?.id).toBe('c')
    expect(choosePlayable([v('a'), v('b'), v('d')], details)?.id).toBe('a')
    expect(choosePlayable([v('b'), v('d'), v('missing')], details)).toBeNull()
    const url = new URL(buildDetailsUrl(['a', 'b'], ' abc '))
    expect(url.origin + url.pathname).toBe('https://www.googleapis.com/youtube/v3/videos')
    expect(url.searchParams.get('id')).toBe('a,b')
    expect(url.searchParams.get('key')).toBe('abc')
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

describe('what a reviewer says after a spin', () => {
  it('names the pick, takes turns, and differs by reviewer', () => {
    const a = reviewerLine(REVIEWERS.reviewbrah, ' Taco Bell ', 0)
    expect(a).toContain('Taco Bell')
    expect(a).not.toContain('{place}')
    expect(a).not.toContain(' Taco Bell ,')
    expect(reviewerLine(REVIEWERS.reviewbrah, 'Taco Bell', 1)).not.toBe(a)
    expect(reviewerLine(REVIEWERS.reviewbrah, 'Taco Bell', 3)).toBe(a)
    expect(reviewerLine(REVIEWERS.wayne, 'Taco Bell', 0)).not.toBe(a)
  })
})

describe('the Plinko board', () => {
  const seeded = (seed: number) => () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }

  it('has a slot for each place, up to eight', () => {
    expect(boardFor(1).slots).toBe(1)
    expect(boardFor(5).slots).toBe(5)
    expect(boardFor(8).slots).toBe(8)
    expect(boardFor(300).slots).toBe(PLINKO_SLOTS)
    for (let n = 1; n <= 12; n++) expect(boardFor(n).cols).toBeGreaterThanOrEqual(6)
  })

  it('sends the ball to the slot that holds the pick, one peg at a time', () => {
    const rng = seeded(7)
    for (let n = 1; n <= 9; n++) {
      const board = boardFor(n)
      for (let column = 0; column < board.cols; column++) {
        for (let turn = 0; turn < 25; turn++) {
          const path = dropPath(board, column, rng)
          expect(path).toHaveLength(board.rows + 1)
          expect(path[path.length - 1]).toBe(2 * column + 1)
          expect(path[0] % 2).toBe(1)
          for (let i = 1; i < path.length; i++) {
            expect(Math.abs(path[i] - path[i - 1])).toBe(1)
            expect(path[i]).toBeGreaterThanOrEqual(1)
            expect(path[i]).toBeLessThanOrEqual(2 * board.cols - 1)
          }
        }
      }
    }
  })

  it('keeps every place in its slot when they all fit', () => {
    const places = ['a', 'b', 'c', 'd']
    expect(dealBoard(places, 2, 8)).toEqual({ shown: places, slot: 2 })
  })

  it('puts the pick and seven others on the board when there are many places', () => {
    const rng = seeded(11)
    const places = Array.from({ length: 140 }, (_, i) => `place ${i}`)
    for (let turn = 0; turn < 50; turn++) {
      const winner = Math.floor(rng() * places.length)
      const { shown, slot } = dealBoard(places, winner, PLINKO_SLOTS, rng)
      expect(shown).toHaveLength(PLINKO_SLOTS)
      expect(shown[slot]).toBe(places[winner])
      expect(new Set(shown).size).toBe(PLINKO_SLOTS)
    }
  })

  it('maps peg columns to slots and fits names on a slot', () => {
    const board = boardFor(3)
    expect(board.per).toBe(2)
    expect([0, 1, 2, 3, 4, 5].map((c) => slotOfColumn(board, c))).toEqual([0, 0, 1, 1, 2, 2])
    expect(slotLines("Raising Cane's Chicken Fingers", 13, 2)).toEqual(["Raising", "Cane's…"])
    expect(slotLines('Taco Bell', 13, 2)).toEqual(['Taco Bell'])
    expect(slotLines('Supercalifragilistic', 8, 2)).toEqual(['Supercal…'])
  })
})

describe("Kara's drawings", () => {
  it('draws every pose in every outfit', () => {
    for (const outfit of Object.keys(OUTFITS) as OutfitId[]) {
      for (const pose of ['idle', 'spin', 'cheer', 'pout', 'sleepy'] as const) {
        const svg = karaSvg(pose, outfit)
        expect(svg.startsWith('<svg')).toBe(true)
        expect(svg).toContain('id="kara"')
        expect(svg).not.toContain('undefined')
        expect(svg).not.toContain('NaN')
        // A browser refuses the whole picture if any tag names an attribute twice.
        for (const tag of svg.match(/<[a-zA-Z][^>]*>/g) ?? []) {
          const names = [...tag.matchAll(/\s([a-zA-Z-]+)="/g)].map((m) => m[1])
          expect(new Set(names).size, tag).toBe(names.length)
        }
      }
    }
  })

  it('gives each outfit its own look and keeps the classic one as it was', () => {
    const idle = (Object.keys(OUTFITS) as OutfitId[]).map((id) => karaSvg('idle', id))
    expect(new Set(idle).size).toBe(idle.length)
    expect(karaSvg('idle', 'classic')).toContain('#7CC8FF')
    expect(karaSvg('idle', 'midnight')).not.toContain('#7CC8FF"')
  })

  it('has an outfit for every theme', () => {
    for (const theme of THEMES) expect(OUTFITS[theme.outfit]).toBeDefined()
  })
})

describe('reading a channel', () => {
  const made = (id: string) => ({ ...REVIEWERS.reviewbrah, channelId: id })
  const page = (titles: string[], next?: string) =>
    new Response(
      JSON.stringify({
        nextPageToken: next,
        items: titles.map((title, i) => ({ snippet: { title, resourceId: { videoId: `${next ?? 'ZZ'}testvid${i}`.padEnd(11, 'x') } } })),
      }),
      { status: 200 },
    )
  const until = (states: ChannelState[], test: (s: ChannelState) => boolean) =>
    new Promise<void>((resolve, reject) => {
      const started = Date.now()
      const look = () => {
        if (states.some(test)) resolve()
        else if (Date.now() - started > 3000) reject(new Error('the read never got there'))
        else setTimeout(look, 5)
      }
      look()
    })

  it('hands on each page as it arrives and finishes with the whole list', async () => {
    const asked: string[] = []
    const fetchFn = (async (input: RequestInfo | URL) => {
      const url = String(input)
      asked.push(url)
      return url.includes('pageToken=P2') ? page(['Golden Wok Review']) : page(['Taco Bell Review', 'A Day Out'], 'P2')
    }) as typeof fetch
    const states: ChannelState[] = []
    watchChannel(made('UCtest-pages'), 'KEY', (s) => states.push(s), { fetchFn })
    await until(states, (s) => s.done)
    expect(states[0]).toEqual({ videos: [], done: false, failed: undefined })
    // The first page is usable before the second has been asked for.
    expect(states.some((s) => !s.done && s.videos.length === 2)).toBe(true)
    expect(states[states.length - 1].videos.map((v) => v.title)).toEqual(['Taco Bell Review', 'A Day Out', 'Golden Wok Review'])
    expect(asked.length).toBe(2)
    // A finished list is not read again.
    const again: ChannelState[] = []
    watchChannel(made('UCtest-pages'), 'KEY', (s) => again.push(s), { fetchFn })
    expect(again).toHaveLength(1)
    expect(again[0].done).toBe(true)
    expect(asked.length).toBe(2)
  })

  it('stops with a reason when YouTube never answers, and carries on from there on the next try', async () => {
    let hang = true
    const asked: string[] = []
    const fetchFn = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      asked.push(url)
      if (!url.includes('pageToken=')) return Promise.resolve(page(['Taco Bell Review'], 'P2'))
      if (!hang) return Promise.resolve(page(['Golden Wok Review']))
      return new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))))
    }) as typeof fetch
    const states: ChannelState[] = []
    watchChannel(made('UCtest-hang'), 'KEY', (s) => states.push(s), { fetchFn, requestMs: 30, limitMs: 40 })
    await until(states, (s) => !!s.failed)
    const failed = states[states.length - 1]
    expect(failed.failed).toBe('slow')
    expect(failed.done).toBe(false)
    // What was read before the stop is still there to match against.
    expect(failed.videos.map((v) => v.title)).toEqual(['Taco Bell Review'])
    // One question, asked twice, then the stop.
    expect(asked.length).toBe(3)

    hang = false
    const retry: ChannelState[] = []
    watchChannel(made('UCtest-hang'), 'KEY', (s) => retry.push(s), { fetchFn })
    await until(retry, (s) => s.done)
    expect(retry[retry.length - 1].videos.map((v) => v.title)).toEqual(['Taco Bell Review', 'Golden Wok Review'])
    // The first page was not asked for again.
    expect(asked.filter((u) => !u.includes('pageToken=')).length).toBe(1)
  })

  it('says so when the key is turned down', async () => {
    const fetchFn = (async () => new Response('{}', { status: 403 })) as typeof fetch
    const states: ChannelState[] = []
    watchChannel(made('UCtest-refused'), 'KEY', (s) => states.push(s), { fetchFn })
    await until(states, (s) => !!s.failed)
    expect(states[states.length - 1].failed).toBe('refused')
  })
})

describe('cuisines', () => {
  const WORLD: OsmElement[] = [
    { type: 'node', id: 31, lat: 39.164, lon: -89.767, tags: { amenity: 'restaurant', name: 'Sample Trattoria', cuisine: 'italian;pizza' } },
    { type: 'node', id: 32, lat: 39.165, lon: -89.767, tags: { amenity: 'restaurant', name: 'Golden Sample Wok', cuisine: 'chinese' } },
    { type: 'node', id: 33, lat: 39.166, lon: -89.767, tags: { amenity: 'restaurant', name: 'Sample Ramen Bar', cuisine: 'ramen' } },
    { type: 'node', id: 34, lat: 39.167, lon: -89.767, tags: { amenity: 'restaurant', name: 'Zorba Grotto', cuisine: 'georgian' } },
    { type: 'node', id: 35, lat: 39.168, lon: -89.767, tags: { amenity: 'restaurant', name: 'Thai Sample Kitchen' } },
    { type: 'node', id: 36, lat: 39.169, lon: -89.767, tags: { amenity: 'fast_food', name: 'Panda Express', brand: 'Panda Express' } },
    { type: 'node', id: 37, lat: 39.17, lon: -89.767, tags: { amenity: 'restaurant', name: 'Sample Cantina', cuisine: 'Mexican, Steak_House' } },
    { type: 'node', id: 38, lat: 39.171, lon: -89.767, tags: { amenity: 'fast_food', name: 'Plain Burgers', cuisine: 'burger' } },
  ]
  const places = mapElements(WORLD, ORIGIN, new Date('2026-12-13T12:00'))
  const nearby = nearbyWords(places)
  const names = (q: string) => applyFilter(places, parseQuery(q, [], nearby).filter).map((p) => p.name)

  it('keeps the map\'s own cuisine words on each place', () => {
    const by = (name: string) => places.find((p) => p.name === name)!.cuisines
    expect(by('Sample Trattoria')).toEqual(['italian', 'pizza'])
    expect(by('Sample Cantina')).toEqual(['mexican', 'steak house'])
    expect(by('Thai Sample Kitchen')).toEqual([])
    // A chain with no cuisine word on the map gets the one it is known for.
    expect(by('Panda Express')).toEqual(['chinese'])
  })
  it('reads a cuisine by name, whether or not one is nearby', () => {
    const p = parseQuery('No Italian')
    expect(p.filter.excludeCuisines).toEqual(['italian'])
    expect(p.chips.map((c) => c.label)).toEqual(['No Italian'])
    expect(p.unmatched).toEqual([])
    const q = parseQuery('No Chinese or Mexican or Ethiopian')
    expect(q.chips.map((c) => c.id)).toEqual(['exclude_category:mexican', 'exclude_cuisine:chinese', 'exclude_cuisine:ethiopian'])
    expect(q.chips.map((c) => c.label)).toEqual(['No Mexican', 'No Chinese', 'No Ethiopian'])
    expect(q.unmatched).toEqual([])
    expect(ids('ethiopian or thai, no szechuan')).toEqual(['include_cuisine:ethiopian', 'include_cuisine:thai', 'exclude_cuisine:chinese'])
    expect(ids('middle eastern')).toEqual(['include_cuisine:middle eastern'])
    expect(parseQuery('thai, not thai').filter.includeCuisines).toEqual([])
    expect(ids('thai, no italian', ['exclude_cuisine:italian'])).toEqual(['include_cuisine:thai'])
  })
  it('learns cuisines and place names from the places that are loaded', () => {
    expect(parseQuery('georgian').unmatched).toEqual(['georgian'])
    expect(parseQuery('georgian', [], nearby).chips.map((c) => c.label)).toEqual(['Georgian'])
    expect(parseQuery('no zorba grotto', [], nearby).chips.map((c) => c.label)).toEqual(['Not Zorba Grotto'])
    expect(parseQuery('golden sample', [], nearby).filter.includeTerms).toEqual(['golden sample'])
    // A food word or a chain still means what it always meant.
    expect(parseQuery('panda express', [], nearby).filter.includeTerms).toEqual(['panda express'])
    expect(parseQuery('pizza', [], nearby).filter.includeCategories).toEqual(['pizza'])
    // A name made only of food words stays the food type.
    const plain = nearbyWords(mapElements([{ type: 'node', id: 40, lat: 39.164, lon: -89.767, tags: { amenity: 'restaurant', name: 'Mexican Food Sample Stop' } }], ORIGIN, new Date('2026-12-13T12:00')))
    expect(parseQuery('no mexican food', [], plain).chips.map((c) => c.id)).toEqual(['exclude_category:mexican'])
    expect(parseQuery('no mexican food sample', [], plain).chips.map((c) => c.label)).toEqual(['Not Mexican Food Sample'])
    // One loose word of a name is not enough to become a filter.
    expect(parseQuery('grotto', [], nearby).unmatched).toEqual(['grotto'])
  })
  it('filters by cuisine words, narrower words and names', () => {
    expect(names('italian')).toEqual(['Sample Trattoria'])
    expect(names('chinese')).toEqual(['Golden Sample Wok', 'Panda Express'])
    expect(names('japanese')).toEqual(['Sample Ramen Bar'])
    expect(names('thai')).toEqual(['Thai Sample Kitchen'])
    expect(names('georgian or steak')).toEqual(['Zorba Grotto', 'Sample Cantina'])
    expect(names('italian or burgers')).toEqual(['Sample Trattoria', 'Plain Burgers'])
    expect(names('no chinese, no italian')).toEqual(['Sample Ramen Bar', 'Zorba Grotto', 'Thai Sample Kitchen', 'Sample Cantina', 'Plain Burgers'])
    // The broad group still covers every cuisine in it.
    expect(names('no asian')).toEqual(['Sample Trattoria', 'Zorba Grotto', 'Thai Sample Kitchen', 'Sample Cantina', 'Plain Burgers'])
    expect(names('ethiopian')).toEqual([])
    expect(servesCuisine(places[0], 'italian')).toBe(true)
    expect(servesCuisine(places[0], 'chinese')).toBe(false)
  })
  it('says plainly what did nothing', () => {
    expect(filterNotes(parseQuery('no ethiopian', [], nearby), places, 3)).toEqual(['The map has no Ethiopian places within 3 mi.'])
    expect(filterNotes(parseQuery('ethiopian or peruvian', [], nearby), places, 5)).toEqual(['The map has no Ethiopian or Peruvian places within 5 mi.'])
    expect(filterNotes(parseQuery('no italian', [], nearby), places, 3)).toEqual([])
    // Before places are loaded nothing is said about what the map has.
    expect(filterNotes(parseQuery('no ethiopian'), [], null)).toEqual([])
    expect(filterNotes(parseQuery('zorblax'), places, 3)).toEqual(["Skipped \u201czorblax\u201d. It isn't a food, a cuisine, a chain or a place nearby."])
    expect(filterNotes(parseQuery('zorblax, quux'), places, 3)).toEqual(["Skipped \u201czorblax\u201d and \u201cquux\u201d. They aren't foods, cuisines, chains or places nearby."])
  })
})

describe('saved settings', () => {
  const withSaved = (saved: object | null) => {
    const store = new Map<string, string>()
    if (saved) store.set('wheel-meal:settings:v1', JSON.stringify(saved))
    const before = (globalThis as { localStorage?: unknown }).localStorage
    ;(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
    try {
      return loadSettings()
    } finally {
      ;(globalThis as { localStorage?: unknown }).localStorage = before
    }
  }
  it('starts on Drive-In with the reviewer shown', () => {
    expect(DEFAULT_SETTINGS.theme).toBe('drivein')
    expect(withSaved(null).theme).toBe('drivein')
    expect(withSaved(null).reviewerShown).toBe(true)
  })
  it('moves a Classic that was only the old default to Drive-In, and keeps a chosen theme', () => {
    expect(withSaved({ theme: 'classic' }).theme).toBe('drivein')
    expect(withSaved({ theme: 'pastel' }).theme).toBe('pastel')
    expect(withSaved({ theme: 'pastel' }).themePicked).toBe(true)
    expect(withSaved({ theme: 'classic', themePicked: true }).theme).toBe('classic')
    expect(withSaved({ theme: 'drivein', themePicked: false }).theme).toBe('drivein')
    expect(withSaved({ theme: 'zen' }).theme).toBe('minimal')
    expect(withSaved({ theme: 'no such theme' }).theme).toBe('drivein')
    expect(withSaved({ reviewerShown: false }).reviewerShown).toBe(false)
  })
})

describe('DoorDash', () => {
  const place = (tags: Record<string, string>) =>
    mapElements([{ type: 'node', id: 1, lat: 39.16, lon: -89.76, tags: { amenity: 'restaurant', ...tags } }], { lat: 39.16, lon: -89.76 }, new Date())[0]

  it('counts a map entry that links to DoorDash or names it as a delivery partner', () => {
    expect(place({ name: 'Sample Noodle House', 'delivery:partner': 'doordash;ubereats' }).doorDash).toBe('listed')
    expect(place({ name: 'Sample Noodle House', 'delivery:doordash': 'yes' }).doorDash).toBe('listed')
    expect(place({ name: 'Sample Noodle House', 'contact:doordash': 'https://www.doordash.com/store/sample-123/' }).doorDash).toBe('listed')
    expect(place({ name: 'Sample Noodle House', website: 'https://order.doordash.com/sample' }).doorDash).toBe('listed')
  })

  it('does not count a no, a look-alike address or a place that only delivers', () => {
    expect(place({ name: 'Sample Noodle House', 'delivery:doordash': 'no' }).doorDash).toBe('unknown')
    expect(place({ name: 'Sample Noodle House', website: 'https://doordash.com.example.net/' }).doorDash).toBe('unknown')
    expect(place({ name: 'Sample Noodle House', delivery: 'yes' }).doorDash).toBe('unknown')
    expect(place({ name: 'Sample Noodle House', amenity: 'fast_food' }).doorDash).toBe('unknown')
  })

  it('counts chains that DoorDash carries, but not ones that deliver another way', () => {
    expect(place({ name: 'Taco Bell', amenity: 'fast_food' }).doorDash).toBe('chain')
    expect(place({ name: "Domino's", amenity: 'fast_food' }).doorDash).toBe('unknown')
    expect(place({ name: 'Waffle House' }).doorDash).toBe('unknown')
  })

  it('keeps only those places when asked', () => {
    const list = [place({ name: 'Taco Bell' }), place({ name: 'Sample Noodle House' }), place({ name: 'Sample Diner', 'delivery:partner': 'DoorDash' })]
    expect(onDoorDash(list).map((p) => p.name)).toEqual(['Taco Bell', 'Sample Diner'])
  })

  it('starts switched off', () => {
    expect(DEFAULT_SETTINGS.doorDashOnly).toBe(false)
  })
})

describe('kept places and DoorDash', () => {
  it('keeps the tags that name DoorDash when it slims an answer for the device', () => {
    const [el] = slimElements([{ type: 'node', id: 9, lat: 39.16, lon: -89.76, tags: { amenity: 'restaurant', name: 'Sample Diner', 'delivery:partner': 'doordash', 'contact:doordash': 'https://www.doordash.com/store/x/', phone: '555' } }])
    expect(el.tags).toEqual({ amenity: 'restaurant', name: 'Sample Diner', 'delivery:partner': 'doordash', 'contact:doordash': 'https://www.doordash.com/store/x/' })
    expect(mapElements([el], { lat: 39.16, lon: -89.76 }, new Date())[0].doorDash).toBe('listed')
  })
})
