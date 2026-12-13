import type { Settings } from './types'

const KEY = 'wheel-meal:settings:v1'

export const WHEEL_SIZES = [6, 8, 10, 12]
export const RADIUS_CHOICES = [1, 2, 3, 5, 10]
export const HISTORY_LIMIT = 10

export const DEFAULT_SETTINGS: Settings = {
  theme: 'anime',
  sound: true,
  haptics: true,
  wheelSize: 10,
  radiusMiles: 3,
  location: null,
  query: '',
  history: [],
  wayneMode: false,
  youtubeKey: '',
}

/** Saved settings, or the defaults. Storage can be missing or blocked, so this never throws. */
export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT_SETTINGS
    const saved = JSON.parse(raw) as Partial<Settings>
    const merged = { ...DEFAULT_SETTINGS, ...saved }
    return {
      ...merged,
      theme: merged.theme === 'zen' ? 'zen' : 'anime',
      wheelSize: WHEEL_SIZES.includes(merged.wheelSize) ? merged.wheelSize : DEFAULT_SETTINGS.wheelSize,
      radiusMiles: RADIUS_CHOICES.includes(merged.radiusMiles) ? merged.radiusMiles : DEFAULT_SETTINGS.radiusMiles,
      location:
        merged.location && Number.isFinite(merged.location.lat) && Number.isFinite(merged.location.lon)
          ? merged.location
          : null,
      history: Array.isArray(merged.history) ? merged.history.slice(0, HISTORY_LIMIT) : [],
      wayneMode: merged.wayneMode === true,
      youtubeKey: typeof merged.youtubeKey === 'string' ? merged.youtubeKey.trim().slice(0, 100) : '',
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // Nothing to do: the app still works for this visit.
  }
}
