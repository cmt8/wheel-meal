/**
 * Finds a channel's video about one place, with the site's YouTube Data API key.
 *
 * The app does not ask YouTube's search for a place. Search always answers with something,
 * related or not, so a bakery could get a pizza chain's review. Instead it reads the titles of
 * every video on the channel once, keeps them for a week, and plays a video only when its title
 * names the place's chain. A place with no such title gets no video.
 *
 * The titles arrive a page at a time, newest first, and each page is handed on as it arrives, so
 * a match can play before the whole channel has been read. Every request has a time limit and so
 * does the whole read, so a search always ends: with a video, with "no review", or with a reason.
 *
 * The key is sent only to Google's API addresses below.
 */
import { CATEGORIES } from './foodbook'
import type { Reviewer } from './reviews'
import { brandFor, containsTerm, normalize } from './text'

export interface ReviewVideo {
  id: string
  title: string
}

/** A channel video with its title also in the normalised form the matching uses. */
export interface ChannelVideo extends ReviewVideo {
  norm: string
}

export type ReviewLookup =
  | { kind: 'found'; video: ReviewVideo }
  | { kind: 'none' }
  /** Google turned the key down, or its daily allowance is used up. */
  | { kind: 'refused' }
  | { kind: 'unreachable' }
  /** YouTube answered, but too slowly to finish in the time allowed. */
  | { kind: 'slow' }

export type ChannelFailure = 'refused' | 'unreachable' | 'slow'

/** How far the reading of a channel has got. `videos` grows until `done`, or stops at `failed`. */
export interface ChannelState {
  videos: ChannelVideo[]
  done: boolean
  failed?: ChannelFailure
}

const API = 'https://www.googleapis.com/youtube/v3'
const OLD_CACHE_KEY = 'wheel-meal:reviews:v1'
const CHANNEL_KEY = 'wheel-meal:channel:v1:'
const CACHE_DAYS = 7
/** Fifty titles a page, so this reads up to 3,000 videos of one channel. */
const MAX_PAGES = 60
/** How many matching videos are checked for one that can play here. */
const CHECK_LIMIT = 25
/** Shorter videos are clips, not reviews. One is played only when the channel has nothing longer. */
const FULL_VIDEO_SECONDS = 120
/** One request that has not answered this soon is dropped and asked once more. */
const REQUEST_MS = 6_000
/** The whole read of a channel stops after this long. What it has read is kept for the next try. */
const READ_LIMIT_MS = 30_000

/** Every channel has a list of all its uploads. Its id is the channel's id with "UU" in front. */
export function uploadsPlaylistId(channelId: string): string {
  return 'UU' + channelId.slice(2)
}

export function buildUploadsUrl(channelId: string, key: string, pageToken?: string): string {
  const params = new URLSearchParams({
    part: 'snippet',
    playlistId: uploadsPlaylistId(channelId),
    maxResults: '50',
    fields: 'nextPageToken,items(snippet(title,resourceId/videoId))',
    key: key.trim(),
  })
  if (pageToken) params.set('pageToken', pageToken)
  return `${API}/playlistItems?${params.toString()}`
}

const VIDEO_ID = /^[\w-]{11}$/

/** One page of the uploads list: its videos, newest first, and the token for the next page. */
export function parseUploads(body: unknown): { videos: ReviewVideo[]; next: string | null } {
  const page = body as { nextPageToken?: unknown; items?: unknown }
  const videos: ReviewVideo[] = []
  for (const item of Array.isArray(page?.items) ? page.items : []) {
    const snippet = (item as { snippet?: { title?: unknown; resourceId?: { videoId?: unknown } } })?.snippet
    const id = snippet?.resourceId?.videoId
    const title = snippet?.title
    if (typeof id === 'string' && VIDEO_ID.test(id) && typeof title === 'string' && title.trim()) {
      videos.push({ id, title: title.trim() })
    }
  }
  return { videos, next: typeof page?.nextPageToken === 'string' && page.nextPageToken ? page.nextPageToken : null }
}

export function buildDetailsUrl(ids: string[], key: string): string {
  const params = new URLSearchParams({
    part: 'status,contentDetails',
    id: ids.join(','),
    fields: 'items(id,status(embeddable,privacyStatus),contentDetails/duration)',
    key: key.trim(),
  })
  return `${API}/videos?${params.toString()}`
}

/** "PT1H2M3S" as seconds. Anything unreadable counts as 0. */
export function durationSeconds(iso: unknown): number {
  const m = typeof iso === 'string' ? /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso) : null
  if (!m) return 0
  return Number(m[1] ?? 0) * 86_400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0)
}

export interface VideoDetails {
  /** True when the video is public and its owner lets other sites play it. */
  playable: boolean
  seconds: number
}

export function parseDetails(body: unknown): Record<string, VideoDetails> {
  const out: Record<string, VideoDetails> = {}
  const items = (body as { items?: unknown })?.items
  for (const item of Array.isArray(items) ? items : []) {
    const v = item as { id?: unknown; status?: { embeddable?: unknown; privacyStatus?: unknown }; contentDetails?: { duration?: unknown } }
    if (typeof v?.id !== 'string') continue
    out[v.id] = {
      playable: v.status?.embeddable === true && v.status?.privacyStatus === 'public',
      seconds: durationSeconds(v.contentDetails?.duration),
    }
  }
  return out
}

export function playerUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`
}

// ---- Which titles are about a place ----

/** Words at the end of a name that say what kind of business it is. A video title leaves them out. */
const SUFFIXES = new Set(['restaurant', 'restaurante', 'grill', 'grille', 'bar', 'cafe', 'kitchen', 'eats', 'eatery', 'co', 'company', 'inc', 'llc'])

/**
 * Words that many unrelated places and many video titles share. A name made only of these
 * ("The Pie Slice", "Hot Noodles", "Golden Wok") cannot show that a video is about that place.
 */
const COMMON = new Set(
  [
    ...CATEGORIES.flatMap((c) => [c.id, ...c.synonyms]).flatMap((s) => normalize(s).split(' ')),
    ...SUFFIXES,
    'the a an and of n at on in to for by with my your our its got get go is it',
    'la el los las de del le da di san santa',
    'new old big little small best good great fresh hot cold fast quick super real fine',
    'house home place spot shop shoppe store stand shack hut joint room garden palace town city village corner street avenue market station',
    'express diner bistro pub tavern lounge cantina taqueria trattoria bakery buffet steakhouse creamery drive thru through',
    'food foods meal meals snack snacks lunch dinner cake cakes pie pies bread toast cheese beef pork steak steaks burger dog dogs wing chip chips fry rice bean beans',
    'pepper peppers jalapeno jalapenos chili chile salsa spice spicy salt sugar honey cream ice',
    'wok grill pit oven fire smoke bowl plate cup',
    'china chinese mexico italian american french tokyo',
    'family original famous classic authentic number no mom mama mamas pop pops papa papas dad uncle aunt grandma',
    'golden red blue green black white lucky happy royal star sun moon',
  ].flatMap((s) => s.split(' ')),
)

/** A name without a leading "the" and without the business words or branch numbers at its end. */
function coreName(raw: string): string[] {
  const words = normalize(raw).split(' ').filter(Boolean)
  if (words[0] === 'the') words.shift()
  while (words.length > 1 && (SUFFIXES.has(words[words.length - 1]) || /^\d+$/.test(words[words.length - 1]))) words.pop()
  return words
}

const distinctive = (word: string) => word.length >= 3 && !/^\d+$/.test(word) && !COMMON.has(word)

/**
 * The text a video title must contain, as whole words, to count as being about this place.
 * An empty answer means no title can show that, so the place never gets a video.
 *
 * - A chain the app knows: the chain's own name ("taco bell", "domino").
 * - A place the map marks as part of a chain: that chain's name, or the place's own name.
 * - Any other place: its whole name, and only when the name is two or more words with at least one
 *   uncommon word in it. A one-word name is too easy to meet by chance in a title.
 */
export function reviewTerms(name: string, brandTag?: string): string[] {
  const known = brandFor(brandTag, name)
  if (known) return [known.term]
  const terms: string[] = []
  if (brandTag) {
    const chain = coreName(brandTag)
    if (chain.some(distinctive) && chain.join('').length >= 4) terms.push(chain.join(' '))
  }
  // A place the map marks as a chain is named after the chain, so its own name counts even as one word.
  const own = coreName(name)
  const longEnough = own.length >= 2 || (!!brandTag && own.join('').length >= 4)
  if (longEnough && own.some(distinctive)) terms.push(own.join(' '))
  return [...new Set(terms)]
}

/** The channel's videos whose titles name the place: titles that say "review" first, then newest first. */
export function reviewsOf(videos: ChannelVideo[], name: string, brandTag?: string): ChannelVideo[] {
  const terms = reviewTerms(name, brandTag)
  if (!terms.length) return []
  const hits = videos.filter((v) => terms.some((t) => containsTerm(v.norm, t)))
  const saysReview = (v: ChannelVideo) => containsTerm(v.norm, 'review')
  return [...hits.filter(saysReview), ...hits.filter((v) => !saysReview(v))]
}

/** Of the matching videos, the first full-length one that can play here, else the first that can play. */
export function choosePlayable(matches: ReviewVideo[], details: Record<string, VideoDetails>): ReviewVideo | null {
  const playable = matches.filter((v) => details[v.id]?.playable)
  return playable.find((v) => details[v.id].seconds >= FULL_VIDEO_SECONDS) ?? playable[0] ?? null
}

// ---- Reading the channel ----

const withNorm = (v: ReviewVideo): ChannelVideo => ({ ...v, norm: normalize(v.title) })

const loaded = new Map<string, { at: number; videos: ChannelVideo[] }>()

function readChannel(channelId: string, now: number): ChannelVideo[] | null {
  const fresh = (at: number) => now - at < CACHE_DAYS * 86_400_000
  const inMemory = loaded.get(channelId)
  if (inMemory && fresh(inMemory.at)) return inMemory.videos
  try {
    const kept = JSON.parse(localStorage.getItem(CHANNEL_KEY + channelId) ?? 'null') as { at?: unknown; videos?: unknown } | null
    if (!kept || typeof kept.at !== 'number' || !fresh(kept.at) || !Array.isArray(kept.videos)) return null
    const videos = kept.videos
      .filter((v): v is [string, string] => Array.isArray(v) && typeof v[0] === 'string' && typeof v[1] === 'string')
      .map(([id, title]) => withNorm({ id, title }))
    loaded.set(channelId, { at: kept.at, videos })
    return videos
  } catch {
    return null
  }
}

function keepChannel(channelId: string, videos: ChannelVideo[], now: number): void {
  loaded.set(channelId, { at: now, videos })
  try {
    // Answers from the earlier search-based lookup could be about another place, so they go.
    localStorage.removeItem(OLD_CACHE_KEY)
    localStorage.setItem(CHANNEL_KEY + channelId, JSON.stringify({ at: now, videos: videos.map((v) => [v.id, v.title]) }))
  } catch {
    // Without storage the list is read again the next time the page opens.
  }
}

type Answer = { kind: 'ok'; body: unknown } | { kind: 'refused' } | { kind: 'unreachable' } | { kind: 'slow' }

export interface ReadOptions {
  fetchFn?: typeof fetch
  requestMs?: number
  limitMs?: number
}

async function askOnce(url: string, fetchFn: typeof fetch, requestMs: number): Promise<Answer> {
  const abort = new AbortController()
  let ranOut = false
  const timer = setTimeout(() => {
    ranOut = true
    abort.abort()
  }, requestMs)
  try {
    const response = await fetchFn(url, { signal: abort.signal })
    if (response.status === 400 || response.status === 401 || response.status === 403) return { kind: 'refused' }
    if (!response.ok) return { kind: 'unreachable' }
    return { kind: 'ok', body: await response.json() }
  } catch {
    return { kind: ranOut ? 'slow' : 'unreachable' }
  } finally {
    clearTimeout(timer)
  }
}

/** One question to YouTube. No answer in time, or a broken one, is asked a second time. */
async function ask(url: string, options: ReadOptions = {}): Promise<Answer> {
  const fetchFn = options.fetchFn ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init))
  const requestMs = options.requestMs ?? REQUEST_MS
  const first = await askOnce(url, fetchFn, requestMs)
  return first.kind === 'unreachable' || first.kind === 'slow' ? askOnce(url, fetchFn, requestMs) : first
}

interface Reading {
  videos: ChannelVideo[]
  /** Where the next page starts. Kept after a failure so the next try carries on from there. */
  token?: string
  pages: number
  running: boolean
  failed?: ChannelFailure
  listeners: Set<(state: ChannelState) => void>
}

const readings = new Map<string, Reading>()

const stateOf = (r: Reading, done = false): ChannelState => ({ videos: r.videos, done, failed: r.failed })

async function read(channelId: string, key: string, r: Reading, options: ReadOptions): Promise<void> {
  const tell = (done = false) => {
    const state = stateOf(r, done)
    for (const listener of [...r.listeners]) listener(state)
  }
  const limitMs = options.limitMs ?? READ_LIMIT_MS
  const started = Date.now()
  r.running = true
  r.failed = undefined
  while (r.pages < MAX_PAGES) {
    if (Date.now() - started > limitMs) {
      r.failed = 'slow'
      break
    }
    const answer = await ask(buildUploadsUrl(channelId, key, r.token), options)
    if (answer.kind !== 'ok') {
      r.failed = Date.now() - started > limitMs ? 'slow' : answer.kind
      break
    }
    const { videos, next } = parseUploads(answer.body)
    r.videos = [...r.videos, ...videos.map(withNorm)]
    r.pages++
    r.token = next ?? undefined
    if (!next) break
    tell()
  }
  r.running = false
  if (r.failed) {
    tell()
    return
  }
  keepChannel(channelId, r.videos, Date.now())
  readings.delete(channelId)
  tell(true)
}

/**
 * Follows the reading of the reviewer's channel. The listener is told at once what is known, then
 * after every page, newest videos first, until the list is complete or the read fails. A complete
 * list is kept for a week, since reading it costs a small part of the key's daily allowance.
 * Returns a function that stops the telling. The read itself goes on, for whoever asks next.
 */
export function watchChannel(
  reviewer: Reviewer,
  key: string,
  listener: (state: ChannelState) => void,
  options: ReadOptions = {},
): () => void {
  const id = reviewer.channelId
  const kept = readChannel(id, Date.now())
  if (kept) {
    listener({ videos: kept, done: true })
    return () => {}
  }
  let r = readings.get(id)
  if (!r) {
    r = { videos: [], pages: 0, running: false, listeners: new Set() }
    readings.set(id, r)
  }
  r.listeners.add(listener)
  if (r.running) listener(stateOf(r))
  else {
    r.failed = undefined
    listener(stateOf(r))
    void read(id, key, r, options)
  }
  const reading = r
  return () => {
    reading.listeners.delete(listener)
  }
}

const chosen = new Map<string, ReviewVideo | null>()

/**
 * The video to play for a place, or none. `matches` comes from reviewsOf, so every candidate is
 * already about the place. This only asks YouTube which of them can play on another site.
 */
export async function pickReview(matches: ReviewVideo[], key: string, options: ReadOptions = {}): Promise<ReviewLookup> {
  const candidates = matches.slice(0, CHECK_LIMIT)
  if (!candidates.length) return { kind: 'none' }
  const slot = candidates.map((v) => v.id).join(',')
  if (chosen.has(slot)) {
    const video = chosen.get(slot)
    return video ? { kind: 'found', video } : { kind: 'none' }
  }
  const answer = await ask(buildDetailsUrl(candidates.map((v) => v.id), key), options)
  if (answer.kind !== 'ok') return answer
  const video = choosePlayable(candidates, parseDetails(answer.body))
  chosen.set(slot, video)
  return video ? { kind: 'found', video } : { kind: 'none' }
}
