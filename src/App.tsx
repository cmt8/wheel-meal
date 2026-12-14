import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import chibiReviewbrah from './assets/chibi_reviewbrah.svg'
import chibiWayne from './assets/chibi_wayne.svg'
import { applyFilter, filterNotes } from './core/filter'
import { formatDistance, milesToMeters, openText } from './core/format'
import { loadSiteConfig } from './core/config'
import { LookupError, fetchNearby, geocodeZip, labelFor, onDoorDash } from './core/osm'
import { nearbyWords, parseQuery } from './core/parser'
import { HISTORY_LIMIT, RADIUS_CHOICES, WHEEL_MAX, loadSettings, saveSettings, wheelCount } from './core/storage'
import { newestVideosUrl, REVIEWERS, reviewerLine, reviewSearchUrl } from './core/reviews'
import { pickReview, playerUrl, reviewsOf, watchChannel, type ChannelState, type ReviewLookup, type ReviewVideo } from './core/youtube'
import { PLINKO_SLOTS } from './core/plinko'
import { THEMES, themeInfo, type GeoPoint, type PickerId, type Place, type Settings } from './core/types'
import { karaUrl, type KaraPose } from './kara/kara'
import { QUICK_WEIGHT, pickWinner, sampleWeighted } from './core/wheel'
import { Plinko } from './ui/Plinko'
import { Wheel, type WheelHandle } from './ui/Wheel'
import { playTick, playWin, unlockSound } from './ui/sound'

type Load = 'idle' | 'loading' | 'ok' | 'error'
type Sheet = 'none' | 'location' | 'settings'
const PICKERS: readonly { id: PickerId; name: string }[] = [
  { id: 'wheel', name: 'Wheel' },
  { id: 'plinko', name: 'Plinko' },
]
/** Deals the wheel. Fast food, chains and places tagged for delivery come up more often than sit-down places. */
const deal = (places: Place[], size: number) => sampleWeighted(places, size, (p) => (p.quick ? QUICK_WEIGHT : 1))

/** The shortest time between two tick buzzes during a spin. */
const BUZZ_GAP_MS = 60

function buzz(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // Vibration is a nicety. A browser that refuses it changes nothing else.
  }
}

type LocationIssue = 'denied' | 'unavailable' | 'insecure' | 'not_found' | 'unreachable' | 'bad_zip'

const ISSUE_TEXT: Record<LocationIssue, string> = {
  denied: 'Location permission was denied. Enter a zip code instead.',
  unavailable: "Couldn't get your location. Enter a zip code instead.",
  insecure: "This page can't read your location. Enter a zip code instead.",
  not_found: 'No place found for that zip code.',
  unreachable: "Couldn't reach the lookup service. Check your connection and try again.",
  bad_zip: 'Enter a five-digit US zip code.',
}

function devicePosition(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator) || window.isSecureContext === false) {
      reject('insecure' satisfies LocationIssue)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => reject((err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable') satisfies LocationIssue),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    )
  })
}

const Icon = {
  pin: (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M12 22s7-6.6 7-12a7 7 0 1 0-14 0c0 5.400 7 12 7 12Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="12" cy="10" r="2.6" fill="currentColor" />
    </svg>
  ),
  gear: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="16" cy="7" r="2.4" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="8" cy="17" r="2.4" fill="none" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  ),
  close: (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  ),
}

function Segmented<T extends string | number>(props: {
  label: string
  value: T
  options: readonly T[]
  text?: (v: T) => string
  onChange: (v: T) => void
}) {
  return (
    <div className="field">
      <div className="field-label">{props.label}</div>
      <div className="segmented" role="radiogroup" aria-label={props.label}>
        {props.options.map((o) => (
          <button key={String(o)} role="radio" aria-checked={o === props.value} className={o === props.value ? 'on' : ''} onClick={() => props.onChange(o)}>
            {props.text ? props.text(o) : String(o)}
          </button>
        ))}
      </div>
    </div>
  )
}

function Toggle(props: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className="toggle-row" role="switch" aria-checked={props.value} onClick={() => props.onChange(!props.value)}>
      <span>{props.label}</span>
      <span className={'switch' + (props.value ? ' on' : '')} aria-hidden="true" />
    </button>
  )
}

function BottomSheet(props: { title: string; onClose?: () => void; children: React.ReactNode }) {
  return (
    <div className="backdrop" onClick={props.onClose}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label={props.title} onClick={(e) => e.stopPropagation()}>
        <header className="sheet-head">
          <h2>{props.title}</h2>
          {props.onClose && (
            <button className="icon-btn" aria-label="Close" onClick={props.onClose}>
              {Icon.close}
            </button>
          )}
        </header>
        {props.children}
      </section>
    </div>
  )
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [queryText, setQueryText] = useState(settings.query)
  const [drop, setDrop] = useState<string[]>([])
  const [all, setAll] = useState<Place[]>([])
  const [load, setLoad] = useState<Load>('idle')
  const [reload, setReload] = useState(0)
  const [loadDetails, setLoadDetails] = useState<string[]>([])
  const [siteKey, setSiteKey] = useState('')
  useEffect(() => {
    let cancelled = false
    void loadSiteConfig().then((config) => {
      if (!cancelled) setSiteKey(config.youtubeKey)
    })
    return () => {
      cancelled = true
    }
  }, [])
  const [vetoed, setVetoed] = useState<string[]>([])
  const [wheel, setWheel] = useState<Place[]>([])
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState<Place | null>(null)
  const [lastPick, setLastPick] = useState<string | null>(null)
  const [reviewPlace, setReviewPlace] = useState<string | null>(null)
  const [review, setReview] = useState<ReviewLookup | 'loading' | null>(null)
  // The titles of the reviewer's videos. A review plays only when one of them names the place.
  const [channel, setChannel] = useState<(ChannelState & { of: string }) | null>(null)
  const [reviewRetry, setReviewRetry] = useState(0)
  // The review found for a channel and place. It stays put while more of the channel's titles arrive.
  const playing = useRef(new Map<string, ReviewVideo>())
  const [sheet, setSheet] = useState<Sheet>('none')
  const [reviewsOpen, setReviewsOpen] = useState(false)
  // After a spin the reviewer pops out and says a line about the pick. It leaves by itself.
  const [say, setSay] = useState<{ place: string; turn: number } | null>(null)
  const sayTurn = useRef(0)
  const reviewsRef = useRef<HTMLElement>(null)
  const [locating, setLocating] = useState(false)
  const [issue, setIssue] = useState<LocationIssue | null>(null)
  const [zip, setZip] = useState('')
  const fxRef = useRef<HTMLDivElement>(null)
  const wheelRef = useRef<WheelHandle>(null)
  const spinAfterDeal = useRef(false)
  const lastBuzz = useRef(0)

  const { theme, picker, location, radiusMiles, wheelSize } = settings
  const plinko = picker === 'plinko'
  const family = themeInfo(theme).family
  const update = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), [])

  useEffect(() => saveSettings(settings), [settings])
  useEffect(() => {
    document.documentElement.dataset.theme = family
    document.documentElement.dataset.skin = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeInfo(theme).chrome)
  }, [theme, family])

  // The filter text settles for a moment before it is applied.
  useEffect(() => {
    if (queryText === settings.query) return
    const timer = setTimeout(() => {
      setDrop([])
      update({ query: queryText })
    }, 400)
    return () => clearTimeout(timer)
  }, [queryText, settings.query, update])

  // Look up places whenever the location or the radius changes.
  const hereLat = location?.lat
  const hereLon = location?.lon
  useEffect(() => {
    if (hereLat == null || hereLon == null) return
    let cancelled = false
    setLoad('loading')
    fetchNearby({ lat: hereLat, lon: hereLon }, milesToMeters(radiusMiles))
      .then((places) => {
        if (cancelled) return
        setAll(places)
        setLoad('ok')
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setLoadDetails(e instanceof LookupError && e.details.length ? e.details : ['The lookup stopped before it reached a map server.'])
        setLoad('error')
      })
    return () => {
      cancelled = true
    }
  }, [hereLat, hereLon, radiusMiles, reload])

  // The loaded places teach the filter their cuisines and names, so anything the map has nearby can be named.
  const nearby = useMemo(() => nearbyWords(all), [all])
  const parsed = useMemo(() => parseQuery(settings.query, drop, nearby), [settings.query, drop, nearby])
  const doorDashOnly = settings.doorDashOnly
  // With the DoorDash switch on, only places that are on DoorDash, as far as the app can tell, are dealt.
  const pool = useMemo(() => (doorDashOnly ? onDoorDash(all) : all), [all, doorDashOnly])
  const candidates = useMemo(
    () => applyFilter(pool, parsed.filter).filter((p) => !vetoed.includes(p.id)),
    [pool, parsed, vetoed],
  )

  // Deal a fresh wheel whenever the list of candidates changes.
  const dealt = wheelCount(wheelSize)
  useEffect(() => {
    setWheel(deal(candidates, dealt))
    setWinner(null)
  }, [candidates, dealt])

  const spin = useCallback(async () => {
    if (spinning || wheel.length === 0 || !wheelRef.current) return
    if (settings.sound) unlockSound()
    const index = pickWinner(wheel.length)
    const picked = wheel[index]
    setWinner(null)
    // The first buzz comes straight from the tap, which is what lets a browser allow the rest.
    if (settings.haptics) {
      buzz(12)
      lastBuzz.current = performance.now()
    }
    setSay(null)
    setSpinning(true)
    await wheelRef.current.spin(index)
    setSpinning(false)
    setWinner(picked)
    setLastPick(picked.name)
    setReviewPlace(picked.name)
    setSay({ place: picked.name, turn: sayTurn.current++ })
    if (settings.sound) playWin(family)
    if (settings.haptics) buzz([45, 70, 45, 70, 110])
    setSettings((s) => ({
      ...s,
      history: [{ name: picked.name, emoji: picked.emoji, at: Date.now() }, ...s.history].slice(0, HISTORY_LIMIT),
    }))
  }, [spinning, wheel, settings.sound, settings.haptics, family])

  // "Spin again" removes the pick, deals a new wheel, then spins it.
  useEffect(() => {
    if (!spinAfterDeal.current || winner || spinning) return
    if (wheel.length === 0) {
      spinAfterDeal.current = false
      return
    }
    // The flag is cleared only when the spin starts, so a new deal in between does not cancel it.
    const timer = setTimeout(() => {
      spinAfterDeal.current = false
      void spin()
    }, 350)
    return () => clearTimeout(timer)
  }, [wheel, winner, spinning, spin])

  // A short buzz as wedges pass the pointer, for the whole spin. Early on the wedges pass faster
  // than a phone can tick, so buzzes are spaced out to stay separate ticks; they get longer and
  // further apart as the wheel slows. Browsers without vibration simply do nothing.
  const onTick = useCallback(
    (slow: boolean) => {
      if (settings.sound) playTick(family)
      if (!settings.haptics) return
      const now = performance.now()
      if (now - lastBuzz.current < BUZZ_GAP_MS) return
      lastBuzz.current = now
      buzz(slow ? 16 : 9)
    },
    [settings.sound, settings.haptics, family],
  )

  const setPlace = (point: GeoPoint) => {
    setVetoed([])
    update({ location: point })
    setReload((n) => n + 1)
    setIssue(null)
    setSheet('none')
  }

  const fromDevice = async () => {
    setLocating(true)
    setIssue(null)
    try {
      const pos = await devicePosition()
      // The lookup starts at once. The name of the area is filled in when it arrives.
      setPlace({ ...pos, label: 'Near you' })
      void labelFor(pos.lat, pos.lon).then((label) =>
        setSettings((s) =>
          s.location && s.location.lat === pos.lat && s.location.lon === pos.lon ? { ...s, location: { ...s.location, label } } : s,
        ),
      )
    } catch (e) {
      setIssue(typeof e === 'string' ? (e as LocationIssue) : 'unavailable')
    } finally {
      setLocating(false)
    }
  }

  const fromZip = async () => {
    if (!/^\d{5}$/.test(zip.trim())) {
      setIssue('bad_zip')
      return
    }
    setLocating(true)
    setIssue(null)
    try {
      setPlace(await geocodeZip(zip))
    } catch (e) {
      setIssue(e instanceof LookupError ? e.kind : 'unreachable')
    } finally {
      setLocating(false)
    }
  }

  const spinAgain = () => {
    if (!winner) return
    spinAfterDeal.current = true
    setVetoed((v) => [...v, winner.id])
    setWinner(null)
  }

  const clearFilter = () => {
    setQueryText('')
    setDrop([])
    update({ query: '' })
  }

  const needsLocation = !location
  const queried = !isEmpty(parsed)
  const filtered = queried || doorDashOnly
  const notes = filterNotes(parsed, all, load === 'ok' ? radiusMiles : null)
  const total = all.length
  const empty = load === 'ok' && wheel.length === 0

  let status: string
  let pose: KaraPose = 'idle'
  if (needsLocation) {
    status = 'Set your location to find food nearby.'
  } else if (load === 'loading' || load === 'idle') {
    status = 'Finding places near you…'
    pose = 'sleepy'
  } else if (load === 'error') {
    status = "Couldn't get places from the map servers."
    pose = 'pout'
  } else if (empty) {
    status = vetoed.length && candidates.length === 0 && applyFilter(pool, parsed.filter).length > 0
      ? "You've turned down every place on the list."
      : doorDashOnly && pool.length === 0 && total > 0
        ? `None of the ${total} places within ${radiusMiles} mi are known to be on DoorDash.`
        : filtered
          ? 'Nothing nearby matches that filter.'
          : `No places within ${radiusMiles} mi.`
    pose = 'pout'
  } else if (spinning) {
    status = plinko ? 'Dropping…' : 'Spinning…'
    pose = 'spin'
  } else if (winner) {
    status = ''
    pose = 'cheer'
  } else {
    const shown = wheel.length
    status =
      plinko && shown > PLINKO_SLOTS
        ? `Each drop puts ${PLINKO_SLOTS} of ${shown} places on the board.`
        : candidates.length > shown
          ? `${shown} of ${candidates.length} places are on the ${plinko ? 'board' : 'wheel'}.`
          : `${shown} ${shown === 1 ? 'place' : 'places'}${doorDashOnly && !queried ? ' on DoorDash' : ''} within ${radiusMiles} mi${queried ? (shown === 1 ? ' matches your filter' : ' match your filter') : ''}.`
  }

  const showPick = winner !== null && !spinning

  // The burst behind the pick is drawn whole where the window has room for it: its width is held to
  // twice the distance from the wheel's centre to the nearer side of the window. On a narrow phone
  // the wheel nearly fills the width, so there the lines run off both sides instead.
  useLayoutEffect(() => {
    const fx = fxRef.current
    if (!showPick || !fx) return
    const fit = () => {
      const stage = fx.parentElement?.getBoundingClientRect()
      const wheelBox = fx.parentElement?.querySelector('.wheel-wrap')?.getBoundingClientRect()
      if (!stage || !wheelBox) return
      const centre = stage.left + stage.width / 2
      const room = Math.min(centre, document.documentElement.clientWidth - centre)
      const wheelRadius = Math.max(wheelBox.width, wheelBox.height) / 2
      if (room >= wheelRadius * 1.3) fx.style.setProperty('--fx-fit', `${Math.floor(room * 2)}px`)
      else fx.style.removeProperty('--fx-fit')
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [showPick, picker])
  const canSpin = load === 'ok' && wheel.length > 0 && !spinning

  const reviewer = settings.wayneMode ? REVIEWERS.wayne : REVIEWERS.reviewbrah
  // The review player uses the key in the site's settings file. Nobody types a key into the app.
  const youtubeKey = siteKey

  // With a key, the channel's video titles are read once places are on the wheel, so the list is
  // usually ready by the time the panel opens. A read list is kept for a week.
  const placesReady = load === 'ok'
  useEffect(() => {
    if (!youtubeKey || !(reviewsOpen || (placesReady && settings.reviewerShown))) {
      setChannel(null)
      return
    }
    const of = reviewer.channelId
    return watchChannel(reviewer, youtubeKey, (state) => setChannel({ ...state, of }))
  }, [reviewer, youtubeKey, reviewsOpen, placesReady, settings.reviewerShown, reviewRetry])

  // Titles count only for the channel they were read from. Right after Wayne mode is switched,
  // the other channel's titles are still here for a moment and must not be matched.
  const ours = channel && channel.of === reviewer.channelId ? channel : null
  const videos = ours ? ours.videos : null
  const brandOf = useMemo(() => new Map(all.map((p) => [p.name, p.brand])), [all])
  const channelDone = ours?.done ?? false
  const channelFailed = ours?.failed
  // The videos about the chosen place, as far as the channel has been read.
  const matches = useMemo(
    () => (videos && reviewPlace ? reviewsOf(videos, reviewPlace, brandOf.get(reviewPlace)) : []),
    [videos, reviewPlace, brandOf],
  )
  const matchIds = matches.map((v) => v.id).join(',')

  // Play a video only when its title names the chosen place. A place with no such video gets none.
  useEffect(() => {
    if (!youtubeKey || !reviewPlace || !reviewsOpen) {
      setReview(null)
      return
    }
    const who = `${reviewer.channelId}|${reviewPlace}`
    const kept = playing.current.get(who)
    if (kept) {
      setReview({ kind: 'found', video: kept })
      return
    }
    if (matches.length === 0) {
      // Until the whole channel is read, a missing title only means "not found yet".
      setReview(channelFailed ? { kind: channelFailed } : channelDone ? { kind: 'none' } : 'loading')
      return
    }
    let current = true
    setReview('loading')
    void pickReview(matches, youtubeKey).then((found) => {
      if (!current) return
      if (found.kind === 'found') playing.current.set(who, found.video)
      setReview(found.kind === 'none' && !channelDone && !channelFailed ? 'loading' : found)
    })
    return () => {
      current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchIds, channelDone, channelFailed, reviewPlace, reviewer, youtubeKey, reviewsOpen, reviewRetry])

  useEffect(() => {
    if (!say) return
    const timer = setTimeout(() => setSay(null), 9000)
    return () => clearTimeout(timer)
  }, [say])
  const talking = Boolean(say && winner && !spinning && !reviewsOpen)

  // The reviews panel closes on Escape or a tap outside it. It never takes focus by itself.
  useEffect(() => {
    if (!reviewsOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setReviewsOpen(false)
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (reviewsRef.current?.contains(target) || target?.closest('[data-opens-reviews]')) return
      setReviewsOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [reviewsOpen])
  const onWebAddress = window.location.protocol === 'https:' || window.location.protocol === 'http:'
  // With a key, the list offers only the places this channel has a video about.
  const reviewPlaces = useMemo(() => {
    const names = [...new Set(wheel.map((p) => p.name))].filter((name) => name !== lastPick)
    if (!youtubeKey) return names
    if (!videos) return []
    return names.filter((name) => reviewsOf(videos, name, brandOf.get(name)).length > 0)
  }, [wheel, lastPick, youtubeKey, videos, brandOf])
  const reviewFound = review !== null && review !== 'loading' && review.kind === 'found'

  return (
    <div className="app">
      <header className="top">
        <h1 className="wordmark">
          {family === 'anime' ? (
            <span className="wm-logo">
              <span className="wm-back" aria-hidden="true">Wheel Meal</span>
              <span className="wm-front">Wheel Meal</span>
              <span className="wm-kana" lang="ja" aria-hidden="true">ホイール・ミール</span>
            </span>
          ) : (
            <span>Wheel Meal</span>
          )}
        </h1>
        <div className="top-actions">
          <button className="icon-btn" aria-label="Settings" onClick={() => setSheet('settings')}>
            {Icon.gear}
          </button>
        </div>
      </header>

      <div className="controls">
      <button className="location" onClick={() => setSheet('location')} disabled={spinning}>
        {Icon.pin}
        <span className="location-label">{location ? location.label || 'Near you' : 'Set your location'}</span>
        {location && <span className="location-radius">{radiusMiles} mi</span>}
      </button>

      <div className="filter">
        <input
          type="text"
          enterKeyHint="done"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          placeholder="Chicken or tacos, no pizza, within 2 mi"
          aria-label="Filter in plain words"
          disabled={spinning}
        />
        {queryText && (
          <button className="filter-clear" aria-label="Clear filter" onClick={clearFilter} disabled={spinning}>
            {Icon.close}
          </button>
        )}
      </div>
      {(parsed.chips.length > 0 || doorDashOnly) && (
        <div className="chips">
          {doorDashOnly && (
            <button className="chip chip-flag" onClick={() => update({ doorDashOnly: false })} disabled={spinning} aria-label="Show places that may not be on DoorDash">
              On DoorDash
              {Icon.close}
            </button>
          )}
          {parsed.chips.map((chip) => (
            <button key={chip.id} className={`chip chip-${chip.kind}`} onClick={() => setDrop((d) => [...d, chip.id])} disabled={spinning} aria-label={`Remove ${chip.label}`}>
              {chip.label}
              {Icon.close}
            </button>
          ))}
        </div>
      )}
      {notes.length > 0 && (
        <div className="filter-notes" role="status">
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      <div className="picker-switch" role="radiogroup" aria-label="Way to pick">
        {PICKERS.map((p) => (
          <button key={p.id} role="radio" aria-checked={picker === p.id} className={picker === p.id ? 'on' : ''} onClick={() => { if (picker !== p.id) { update({ picker: p.id }); setWinner(null) } }} disabled={spinning}>
            {p.name}
          </button>
        ))}
      </div>
      </div>

      <main className={'stage' + (plinko ? ' is-plinko' : '')}>
        {winner && !spinning && (
          <div className="stage-fx" ref={fxRef} aria-hidden="true">
            {family === 'anime' ? (
              <>
                <span className="fx-rays" />
                <span className="fx-sparks">
                  {Array.from({ length: 12 }, (_, i) => (
                    <span key={i} className="fx-spark" style={{ ['--i' as string]: i }} />
                  ))}
                </span>
              </>
            ) : (
              <span className="fx-sparks">
                <span className="fx-ring" />
                <span className="fx-ring" />
              </span>
            )}
          </div>
        )}
        <div className={'wheel-wrap' + (wheel.length === 0 ? ' is-empty' : '') + (load === 'loading' ? ' is-loading' : '')}>
          {plinko ? (
            <Plinko ref={wheelRef} places={wheel} theme={family} onTick={onTick} />
          ) : (
            <Wheel ref={wheelRef} places={wheel} theme={family} onTick={onTick} />
          )}
        </div>
      </main>

      <div className="side">
      <footer className="dock">
        <img className="kara" src={karaUrl(pose, themeInfo(theme).outfit)} alt="Kara, the hostess" />
        <div className="dock-main">
          {/* The reviewer stands whole at the corner of the status, and speaks from there after a spin. */}
          {settings.reviewerShown && <div className={'reviewer' + (plinko ? ' by-board' : '')}>
            <button
              className={'reviews-tab' + (reviewsOpen ? ' open' : '') + (talking ? ' talking' : '')}
              data-opens-reviews
              aria-expanded={reviewsOpen}
              aria-controls="reviews-panel"
              aria-label={`${reviewsOpen ? 'Close' : 'Open'} ${reviewer.name}'s reviews`}
              onClick={() => setReviewsOpen((open) => !open)}
            >
              <img key={`${reviewer.name}:${lastPick ?? ''}`} src={settings.wayneMode ? chibiWayne : chibiReviewbrah} alt="" />
            </button>
            {talking && say && (
              <button key={say.turn} className="reviewer-say" data-opens-reviews onClick={() => setReviewsOpen(true)}>
                <span className="reviewer-say-name">{reviewer.name}</span>
                {reviewerLine(reviewer, say.place, say.turn)}
              </button>
            )}
          </div>}
          <div className={'status' + (showPick ? ' pick' : '')} aria-live="polite">
            {family === 'anime' && <span className="status-name" aria-hidden="true">Kara</span>}
            {showPick ? (
              <>
                <span className="pick-kicker">{plinko ? 'The ball picked' : 'The wheel picked'}</span>
                <strong className="pick-name"><span>{winner.name}</span></strong>
                <span className="pick-meta">
                  {winner.emoji} {winner.categoryLabel} · {formatDistance(winner.distanceM)} ·{' '}
                  <span className={winner.openNow === false ? 'warn' : ''}>{openText(winner.openNow)}</span>
                </span>
              </>
            ) : (
              status
            )}
          </div>
          <div className="dock-actions">
            {needsLocation ? (
              <button className="primary" onClick={() => setSheet('location')}>Set Location</button>
            ) : load === 'error' ? (
              <button className="primary" onClick={() => setReload((n) => n + 1)}>Try Again</button>
            ) : empty ? (
              vetoed.length > 0 && !filtered ? (
                <button className="primary" onClick={() => setVetoed([])}>Start Over</button>
              ) : filtered ? (
                <button className="primary" onClick={() => { clearFilter(); setVetoed([]) }}>Clear Filter</button>
              ) : (
                <button className="primary" onClick={() => setSheet('location')}>Change Area</button>
              )
            ) : showPick ? (
              <>
                <button className="primary pick-go" onClick={spinAgain}>{plinko ? 'Drop Again' : 'Spin Again'}</button>
              </>
            ) : (
              <>
                <button className="primary spin" onClick={() => void spin()} disabled={!canSpin}>
                  {plinko ? 'Drop' : 'Spin'}
                </button>
                {candidates.length > wheel.length && (
                  <button className="secondary" onClick={() => { setWheel(deal(candidates, dealt)); setWinner(null) }} disabled={!canSpin}>
                    Shuffle
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </footer>

      {showPick && (
        <div className="pick-more">
          <p className="pick-sub">
            {[
              winner.address,
              winner.locationsNearby > 1 ? `${winner.locationsNearby} locations nearby, this is the closest` : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <div className="result-links">
            <a href={winner.links.maps} target="_blank" rel="noopener noreferrer">Directions</a>
            {winner.links.website && <a href={winner.links.website} target="_blank" rel="noopener noreferrer">Website</a>}
            <button data-opens-reviews onClick={() => setReviewsOpen(true)}>{reviewer.name}'s Review</button>
          </div>
        </div>
      )}
      {/* On a wide window in the Minimal theme the reviewer's line sits under the pick instead of in a bubble. */}
      {settings.reviewerShown && talking && say && (
        <button key={say.turn} className="reviewer-caption" data-opens-reviews onClick={() => setReviewsOpen(true)}>
          <span className="reviewer-say-name">{reviewer.name}</span>
          {reviewerLine(reviewer, say.place, say.turn)}
        </button>
      )}
      </div>

      {load === 'error' && !needsLocation && (
        <div className="lookup-details">
          <p>What each map server said:</p>
          <ul>
            {loadDetails.map((line) => (
              <li key={line}>{line}</li>
            ))}
            {typeof navigator !== 'undefined' && navigator.onLine === false && <li>This device reports that it is offline.</li>}
          </ul>
        </div>
      )}
      <section
        id="reviews-panel"
        ref={reviewsRef}
        className={'reviews' + (reviewsOpen ? ' open' : '')}
        aria-label="Reviews"
        aria-hidden={!reviewsOpen}
      >
        <div className="reviews-head">
          <img
            className="reviews-chibi"
            src={settings.wayneMode ? chibiWayne : chibiReviewbrah}
            alt={`${reviewer.name}, drawn as a chibi`}
          />
          <div className="reviews-title">
            <h2>{reviewer.name}'s Reviews</h2>
            <p>{reviewer.channel} on YouTube</p>
          </div>
          <button className="icon-btn reviews-close" aria-label="Close reviews" onClick={() => setReviewsOpen(false)}>
            {Icon.close}
          </button>
        </div>
        <Toggle label="Wayne mode" value={settings.wayneMode} onChange={(v) => update({ wayneMode: v })} />
        {!youtubeKey ? null : !reviewPlace ? (
          <p className="reviews-note">
            {reviewPlaces.length > 0
              ? 'Make a pick, or tap a place below, to play a review here.'
              : 'Make a pick to see whether this channel has a review of it.'}
          </p>
        ) : review === 'loading' || review === null ? (
          <p className="reviews-note" aria-live="polite">Looking for a review of {reviewPlace}.</p>
        ) : review.kind === 'found' ? (
          <>
            <p className="reviews-label">Review of {reviewPlace}</p>
            <div className="reviews-player">
              <iframe
                key={review.video.id}
                src={playerUrl(review.video.id)}
                title={review.video.title || `Review of ${reviewPlace}`}
                loading="lazy"
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
            {review.video.title && <p className="reviews-video-title">{review.video.title}</p>}
            {!onWebAddress && (
              <p className="reviews-note">YouTube may refuse to play here. The player needs this app opened from a web address, not as a file.</p>
            )}
          </>
        ) : (
          <>
            <p className="reviews-note" aria-live="polite">
              {review.kind === 'none'
                ? `No review of ${reviewPlace} on this channel.`
                : review.kind === 'refused'
                  ? 'YouTube turned the request down, or the daily allowance is used up. Try again tomorrow.'
                  : review.kind === 'slow'
                    ? 'YouTube is answering slowly, so the search stopped.'
                    : 'YouTube could not be reached.'}
            </p>
            {(review.kind === 'slow' || review.kind === 'unreachable') && (
              <button className="reviews-pick reviews-retry" onClick={() => setReviewRetry((n) => n + 1)}>
                Try Again
              </button>
            )}
          </>
        )}
        {youtubeKey ? (
          reviewPlace && reviewFound && (
          <a className="reviews-pick" href={reviewSearchUrl(reviewer, reviewPlace)} target="_blank" rel="noopener noreferrer">
            More Reviews on YouTube
          </a>
          )
        ) : (
          lastPick && (
            <a className="reviews-pick" href={reviewSearchUrl(reviewer, lastPick)} target="_blank" rel="noopener noreferrer">
              Reviews of {lastPick}
            </a>
          )
        )}
        {reviewPlaces.length > 0 && (
          <>
            <p className="reviews-label">{youtubeKey ? 'Play a review of a place on the wheel' : 'Reviews of the places on the wheel'}</p>
            <div className="reviews-places">
              {reviewPlaces.map((name) =>
                youtubeKey ? (
                  <button key={name} className={name === reviewPlace ? 'on' : ''} aria-pressed={name === reviewPlace} onClick={() => setReviewPlace(name)}>
                    {name}
                  </button>
                ) : (
                  <a key={name} href={reviewSearchUrl(reviewer, name)} target="_blank" rel="noopener noreferrer">
                    {name}
                  </a>
                ),
              )}
            </div>
          </>
        )}
        <a className="reviews-newest" href={newestVideosUrl(reviewer)} target="_blank" rel="noopener noreferrer">
          Newest videos
        </a>
        {!youtubeKey && <p className="reviews-note">Each link opens the channel on YouTube.</p>}
      </section>
      <p className="credit">
        Places from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>
        {total > 0 && load === 'ok' ? ` · ${total} places nearby` : ''}
      </p>

      {(sheet === 'location' || (needsLocation && sheet !== 'settings')) && (
        <BottomSheet title="Where Are You?" onClose={location ? () => setSheet('none') : undefined}>
          <button className="primary" onClick={() => void fromDevice()} disabled={locating}>
            {locating ? 'Looking…' : 'Use My Location'}
          </button>
          <div className="or">or</div>
          <form className="zip" onSubmit={(e) => { e.preventDefault(); void fromZip() }}>
            <input
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={5}
              value={zip}
              onChange={(e) => setZip(e.target.value.replace(/\D/g, ''))}
              placeholder="Zip code"
              aria-label="Zip code"
            />
            <button className="secondary" type="submit" disabled={locating}>Search</button>
          </form>
          {issue && <p className="issue" role="alert">{ISSUE_TEXT[issue]}</p>}
          <Segmented label="Search radius" value={radiusMiles} options={RADIUS_CHOICES} text={(v) => `${v} mi`} onChange={(v) => update({ radiusMiles: v })} />
        </BottomSheet>
      )}

      {sheet === 'settings' && (
        <BottomSheet title="Settings" onClose={() => setSheet('none')}>
          <div className="field">
            <div className="field-label">Theme</div>
            <div className="theme-grid" role="radiogroup" aria-label="Theme">
              {THEMES.map((t) => (
                <button key={t.id} role="radio" aria-checked={theme === t.id} className={'theme-card' + (theme === t.id ? ' on' : '')} onClick={() => update({ theme: t.id, themePicked: true })}>
                  <span className="theme-swatch" aria-hidden="true">
                    {t.swatch.map((c) => (
                      <i key={c} style={{ background: c }} />
                    ))}
                  </span>
                  <span className="theme-name">{t.name}</span>
                  <span className="theme-note">{t.note}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="wheel-size">Places on the wheel</label>
            <div className="zip">
              <input
                id="wheel-size"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={3}
                placeholder="All"
                value={wheelSize > 0 ? String(wheelSize) : ''}
                onChange={(e) => {
                  const n = parseInt(e.target.value.replace(/\D/g, ''), 10)
                  update({ wheelSize: Number.isFinite(n) ? Math.min(WHEEL_MAX, n) : 0 })
                }}
              />
              <button className={'secondary' + (wheelSize === 0 ? ' on' : '')} aria-pressed={wheelSize === 0} onClick={() => update({ wheelSize: 0 })}>
                All
              </button>
            </div>
            <p className="fineprint">Type any number, or choose All to put every place that passes the filter on the wheel.</p>
          </div>
          <Segmented label="Search radius" value={radiusMiles} options={RADIUS_CHOICES} text={(v) => `${v} mi`} onChange={(v) => update({ radiusMiles: v })} />
          <Toggle label="Sound" value={settings.sound} onChange={(v) => update({ sound: v })} />
          <Toggle label="Vibration" value={settings.haptics} onChange={(v) => update({ haptics: v })} />
          <Toggle label="Reviewer chibi" value={settings.reviewerShown} onChange={(v) => update({ reviewerShown: v })} />
          <div className="field">
            <Toggle label="Only places on DoorDash" value={doorDashOnly} onChange={(v) => update({ doorDashOnly: v })} />
            <p className="fineprint">
              DoorDash can't be asked from here, so this keeps chains that DoorDash carries and places the map links to DoorDash.
              Local places that are on DoorDash with no sign on the map are left off.
            </p>
          </div>
          {settings.history.length > 0 && (
            <div className="field">
              <div className="field-label">Recent picks</div>
              <ul className="history">
                {settings.history.map((h) => (
                  <li key={h.at}>
                    <span>{h.emoji} {h.name}</span>
                    <time>{new Date(h.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="fineprint">
            Place data © OpenStreetMap contributors. Your location stays in this browser and is only sent to the map lookup.
          </p>
        </BottomSheet>
      )}
    </div>
  )
}

function isEmpty(parsed: { chips: unknown[] }): boolean {
  return parsed.chips.length === 0
}
