// Reads the common subset of OpenStreetMap `opening_hours`. Anything it cannot read is
// "unknown" (null), never a guess.

const DAYS = ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su']

type Range = [start: number, end: number] // minutes from midnight; end may be past 1440

function parseDays(part: string): Set<number> | 'skip' | null {
  const days = new Set<number>()
  let sawRealDay = false
  for (const item of part.split(',')) {
    const token = item.trim().toLowerCase()
    if (!token) continue
    if (token === 'ph' || token === 'sh') continue
    const [a, b] = token.split('-').map((t) => t.trim())
    const from = DAYS.indexOf(a)
    if (from < 0) return null
    sawRealDay = true
    if (b === undefined) {
      days.add(from)
      continue
    }
    const to = DAYS.indexOf(b)
    if (to < 0) return null
    for (let d = from; ; d = (d + 1) % 7) {
      days.add(d)
      if (d === to) break
    }
  }
  return sawRealDay ? days : 'skip'
}

function parseRanges(part: string): Range[] | null {
  const ranges: Range[] = []
  for (const item of part.split(',')) {
    const m = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(item.trim())
    if (!m) return null
    const start = +m[1] * 60 + +m[2]
    let end = +m[3] * 60 + +m[4]
    if (start > 1440 || end > 1440 || +m[2] > 59 || +m[4] > 59) return null
    if (end <= start) end += 1440
    ranges.push([start, end])
  }
  return ranges.length ? ranges : null
}

/** Whether a place with these hours is open at `now` (local time). null when it cannot tell. */
export function isOpenAt(spec: string | undefined | null, now: Date): boolean | null {
  const text = (spec ?? '').trim()
  if (!text) return null
  if (text === '24/7') return true

  const week: (Range[] | undefined)[] = new Array(7).fill(undefined)
  let any = false
  for (const rawRule of text.split(';')) {
    const rule = rawRule.trim()
    if (!rule) continue
    const split = rule.search(/\d|\b(off|closed)\b/i)
    if (split < 0) return null
    const dayPart = rule.slice(0, split).replace(/:\s*$/, '').trim()
    const timePart = rule.slice(split).trim()

    let days: Set<number>
    if (!dayPart) {
      days = new Set([0, 1, 2, 3, 4, 5, 6])
    } else {
      const parsed = parseDays(dayPart)
      if (parsed === null) return null
      if (parsed === 'skip') continue
      days = parsed
    }

    let ranges: Range[]
    if (/^(off|closed)$/i.test(timePart)) {
      ranges = []
    } else {
      const parsed = parseRanges(timePart)
      if (!parsed) return null
      ranges = parsed
    }
    for (const d of days) week[d] = ranges
    any = true
  }
  if (!any) return null

  const today = (now.getDay() + 6) % 7 // Monday = 0
  const yesterday = (today + 6) % 7
  const minute = now.getHours() * 60 + now.getMinutes()
  for (const [start, end] of week[today] ?? []) {
    if (minute >= start && minute < end) return true
  }
  for (const [, end] of week[yesterday] ?? []) {
    if (end > 1440 && minute < end - 1440) return true
  }
  return false
}
