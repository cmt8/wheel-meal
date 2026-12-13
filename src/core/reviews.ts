/**
 * The two review channels. A browser alone cannot list or search a channel's videos: that needs
 * a YouTube API key, and the channel's feed does not allow other sites to read it. So every link
 * here opens YouTube itself, on the channel's own search for a place or on its newest videos.
 * Playing a review inside the app is in youtube.ts and uses the person's own key.
 */
export type ReviewerId = 'reviewbrah' | 'wayne'

export interface Reviewer {
  id: ReviewerId
  /** Name used in headings. */
  name: string
  /** Channel name as YouTube shows it. */
  channel: string
  handle: string
  /** YouTube's id for the channel, read from the channel's own page. */
  channelId: string
}

export const REVIEWERS: Record<ReviewerId, Reviewer> = {
  reviewbrah: { id: 'reviewbrah', name: 'Reviewbrah', channel: 'TheReportOfTheWeek', handle: 'TheReportOfTheWeek', channelId: 'UCeR0n8d3ShTn_yrMhpwyE1Q' },
  wayne: { id: 'wayne', name: 'Wayne Dang', channel: 'Wayne Dang', handle: 'DangItsWayne', channelId: 'UC6h9CDGqxtBCVm3q6dqF9XA' },
}

const BASE = 'https://www.youtube.com/@'

/** The channel's own search for one place. */
export function reviewSearchUrl(reviewer: Reviewer, placeName: string): string {
  return `${BASE}${reviewer.handle}/search?query=${encodeURIComponent(placeName.trim())}`
}

/** The channel's videos, newest first. */
export function newestVideosUrl(reviewer: Reviewer): string {
  return `${BASE}${reviewer.handle}/videos`
}
