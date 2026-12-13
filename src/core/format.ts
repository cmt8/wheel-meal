import type { Delivery, Place } from './types'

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

export function deliveryText(delivery: Delivery): string {
  if (delivery === 'yes') return 'Delivers'
  if (delivery === 'likely') return 'Usually on delivery apps'
  if (delivery === 'no') return 'No delivery of its own'
  return 'Delivery not listed'
}

export function placeSummary(place: Place): string {
  return [place.categoryLabel, formatDistance(place.distanceM)].filter(Boolean).join(' · ')
}
