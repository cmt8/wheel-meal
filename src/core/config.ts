// Site settings that the site's owner sets for every visitor, read from config.json next to the page.

export interface SiteConfig {
  /** A YouTube Data API key used for every visitor. A key typed in Settings is used instead. */
  youtubeKey: string
}

export const EMPTY_CONFIG: SiteConfig = { youtubeKey: '' }

/** Reads the text of config.json. Anything that is not a plausible key counts as no key. */
export function parseSiteConfig(body: unknown): SiteConfig {
  const raw = body && typeof body === 'object' ? (body as Record<string, unknown>).youtubeKey : undefined
  const key = typeof raw === 'string' ? raw.trim() : ''
  return { youtubeKey: /^[\w-]{20,100}$/.test(key) ? key : '' }
}

/** Loads config.json from the page's own folder. Never throws; a missing file means no site key. */
export async function loadSiteConfig(fetchFn: typeof fetch = (input, init) => fetch(input, init)): Promise<SiteConfig> {
  if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return EMPTY_CONFIG
  try {
    const res = await fetchFn('./config.json', { cache: 'no-store' })
    if (!res.ok) return EMPTY_CONFIG
    return parseSiteConfig(await res.json())
  } catch {
    return EMPTY_CONFIG
  }
}
