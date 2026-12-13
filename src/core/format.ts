import type { DoorDash, Place } from './types'

export const METERS_PER_MILE = 1609.344

export function milesToMeters(miles: number): number {
  return Math.round(miles * METERS_PER_MILE)
}

/** "0.8 mi", "12 mi", or feet under a tenth of a mile ("350 ft"). */
export function formatDistance(meters: number): string {
  const miles = Math.max(0, meters) / METERS_PER_MILE
  if (miles < 0.1) return `${Math.round((miles * 5280) / 10) * 10} ft`
  if (miles >= 9.95) return `${Math.round(miles)} mi`
  return `${miles.toFixed(1)} mi`
}

export function openText(openNow: boolean | null): string {
  if (openNow === true) return 'Open now'
  if (openNow === false) return 'Closed now'
  return 'Hours not listed'
}

export function doorDashText(doorDash: DoorDash): string {
  if (doorDash === 'listed') return 'DoorDash page on the map'
  if (doorDash === 'likely') return 'Likely on DoorDash'
  return 'Not known to be on DoorDash'
}

export function placeSummary(place: Place): string {
  return [place.categoryLabel, formatDistance(place.distanceM)].filter(Boolean).join(' · ')
}
