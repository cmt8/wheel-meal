/**
 * Finds a channel's video about one place, with the person's own YouTube Data API key.
 * There is no way to do this from a browser without a key: YouTube's search needs one.
 * The key is sent only to Google's API address below.
 */
import type { Reviewer } from './reviews'
import { normalize } from './text'

export interface ReviewVideo {
  id: string
  title: string
}

export type ReviewLookup =
  | { kind: 'found'; video: ReviewVideo }
  | { kind: 'none' }
  /** Google turned the key down, or its daily allowance is used up. */
  | { kind: 'refused' }
  | { kind: 'unreachable' }

const SEARCH = 'https://www.googleapis.com/youtube/v3/search'
const CACHE_KEY = 'wheel-meal:reviews:v1'
const CACHE_DAYS = 7
const CACHE_LIMIT = 150

export function buildSearchUrl(channelId: string, place: string, key: string): string {
  const params = new URLSearchParams({
    part: 'snippet',
    channelId,
    q: place.trim(),
    type: 'video',
    videoEmbeddable: 'true',
    maxResults: '1',
    fields: 'items(id/videoId,snippet/title)',
    key: key.trim(),
  })
  return `${SEARCH}?${params.toString()}`
}

/** Titles arrive with a few characters written as codes. */
export function decodeTitle(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

/** The first usable video in a search answer, or null. */
export function parseSearch(body: unknown): ReviewVideo | null {
  const items = (body as { items?: unknown })?.items
  if (!Array.isArray(items)) return null
  for (const item of items) {
    const id = (item as { id?: { videoId?: unknown } })?.id?.videoId
    const title = (item as { snippet?: { title?: unknown } })?.snippet?.title
    if (typeof id === 'string' && /^[\w-]{11}$/.test(id)) {
      return { id, title: typeof title === 'string' ? decodeTitle(title) : '' }
    }
  }
  return null
}

export function playerUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`
}

type Cache = Record<string, { at: number; video: ReviewVideo | null }>

function readCache(): Cache {
  try {
    return (JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Cache) ?? {}
  } catch {
    return {}
  }
}

function writeCache(cache: Cache): void {
  try {
    const newest = Object.entries(cache)
      .sort((a, b) => b[1].at - a[1].at)
      .slice(0, CACHE_LIMIT)
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(newest)))
  } catch {
    // Without storage every lookup simply asks again.
  }
}

/** Each search uses part of the key's daily allowance, so answers are kept for a week. */
export async function findReview(reviewer: Reviewer, place: string, key: string, now = Date.now()): Promise<ReviewLookup> {
  const slot = `${reviewer.channelId}|${normalize(place)}`
  const cache = readCache()
  const kept = cache[slot]
  if (kept && now - kept.at < CACHE_DAYS * 86_400_000) {
    return kept.video ? { kind: 'found', video: kept.video } : { kind: 'none' }
  }
  let response: Response
  try {
    response = await fetch(buildSearchUrl(reviewer.channelId, place, key))
  } catch {
    return { kind: 'unreachable' }
  }
  if (response.status === 400 || response.status === 401 || response.status === 403) return { kind: 'refused' }
  if (!response.ok) return { kind: 'unreachable' }
  let video: ReviewVideo | null
  try {
    video = parseSearch(await response.json())
  } catch {
    return { kind: 'unreachable' }
  }
  cache[slot] = { at: now, video }
  writeCache(cache)
  return video ? { kind: 'found', video } : { kind: 'none' }
}
