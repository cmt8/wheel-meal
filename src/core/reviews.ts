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

/**
 * What a reviewer's chibi says when it pops out after a spin. Each line only offers to look for
 * a review. None of them gives an opinion of the place, since the real person never said one here.
 */
const LINES: Record<ReviewerId, readonly string[]> = {
  reviewbrah: [
    '{place}, is it? I may have a review of that.',
    '{place}. Let me see whether I have reviewed it.',
    'I may have a report on {place}. Shall we look?',
  ],
  wayne: [
    "{place}! Let's see if I've got a review.",
    '{place}? I might have tried that one.',
    "Want to see if I've reviewed {place}?",
  ],
}

/** The line for one pick. `turn` counts the picks, so the lines take turns. */
export function reviewerLine(reviewer: Reviewer, placeName: string, turn: number): string {
  const lines = LINES[reviewer.id]
  return lines[((turn % lines.length) + lines.length) % lines.length].replace('{place}', placeName.trim())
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
