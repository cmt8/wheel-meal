import { THEMES, type Settings } from './types'

const KEY = 'wheel-meal:settings:v1'

/** The most wedges the wheel draws. "All" means every place, up to this many. */
export const WHEEL_MAX = 500
export const WHEEL_MIN = 2

/** The number of wedges to deal for a saved wheel size, where 0 means all. */
export function wheelCount(wheelSize: number): number {
  if (!Number.isFinite(wheelSize) || wheelSize <= 0) return WHEEL_MAX
  return Math.min(WHEEL_MAX, Math.max(WHEEL_MIN, Math.round(wheelSize)))
}
export const RADIUS_CHOICES = [1, 2, 3, 5, 10]
export const HISTORY_LIMIT = 10

export const DEFAULT_SETTINGS: Settings = {
  theme: 'drivein',
  themePicked: false,
  picker: 'wheel',
  sound: true,
  haptics: true,
  wheelSize: 10,
  radiusMiles: 3,
  location: null,
  query: '',
  history: [],
  wayneMode: false,
  reviewerShown: true,
  doorDashOnly: false,
}

/** Saved settings, or the defaults. Storage can be missing or blocked, so this never throws. */
export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT_SETTINGS
    // An older version kept a YouTube key typed in Settings. It is dropped here and never used.
    const { youtubeKey: _dropped, ...saved } = JSON.parse(raw) as Partial<Settings> & { youtubeKey?: unknown }
    const merged = { ...DEFAULT_SETTINGS, ...saved }
    // Earlier versions had two modes, saved as 'anime' and 'zen'.
    const savedTheme = (merged.theme as string) === 'zen' ? 'minimal' : THEMES.some((t) => t.id === merged.theme) ? merged.theme : DEFAULT_SETTINGS.theme
    // Classic used to be the default and was saved without anyone choosing it. Unless the theme was
    // chosen in Settings since, a saved Classic follows the default, which is now Drive-In.
    const themePicked = merged.themePicked === true || (saved.themePicked === undefined && savedTheme !== 'classic')
    return {
      ...merged,
      theme: themePicked ? savedTheme : DEFAULT_SETTINGS.theme,
      themePicked,
      picker: merged.picker === 'plinko' ? 'plinko' : 'wheel',
      wheelSize:
        Number.isInteger(merged.wheelSize) && merged.wheelSize >= 0 && merged.wheelSize <= WHEEL_MAX
          ? merged.wheelSize
          : DEFAULT_SETTINGS.wheelSize,
      radiusMiles: RADIUS_CHOICES.includes(merged.radiusMiles) ? merged.radiusMiles : DEFAULT_SETTINGS.radiusMiles,
      location:
        merged.location && Number.isFinite(merged.location.lat) && Number.isFinite(merged.location.lon)
          ? merged.location
          : null,
      history: Array.isArray(merged.history) ? merged.history.slice(0, HISTORY_LIMIT) : [],
      wayneMode: merged.wayneMode === true,
      reviewerShown: merged.reviewerShown !== false,
      doorDashOnly: merged.doorDashOnly === true,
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
