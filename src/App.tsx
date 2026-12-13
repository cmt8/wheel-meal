import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import chibiReviewbrah from './assets/chibi_reviewbrah.svg'
import chibiWayne from './assets/chibi_wayne.svg'
import burstUrl from './assets/fx_burst.svg'
import karaCheer from './assets/kara_cheer.svg'
import karaIdle from './assets/kara_idle.svg'
import karaPout from './assets/kara_pout.svg'
import karaSleepy from './assets/kara_sleepy.svg'
import karaSpin from './assets/kara_spin.svg'
import sealUrl from './assets/seal.svg'
import { applyFilter } from './core/filter'
import { deliveryText, formatDistance, milesToMeters, openText } from './core/format'
import { loadSiteConfig } from './core/config'
import { LookupError, fetchNearby, geocodeZip, labelFor } from './core/osm'
import { parseQuery } from './core/parser'
import { HISTORY_LIMIT, RADIUS_CHOICES, WHEEL_SIZES, loadSettings, saveSettings } from './core/storage'
import { newestVideosUrl, REVIEWERS, reviewSearchUrl } from './core/reviews'
import { findReview, playerUrl, type ReviewLookup } from './core/youtube'
import type { GeoPoint, Place, Settings } from './core/types'
import { pickWinner, sample } from './core/wheel'
import { Wheel, type WheelHandle } from './ui/Wheel'
import { playTick, playWin, unlockSound } from './ui/sound'

type Load = 'idle' | 'loading' | 'ok' | 'error'
type Sheet = 'none' | 'location' | 'settings'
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
  const [sheet, setSheet] = useState<Sheet>('none')
  const [locating, setLocating] = useState(false)
  const [issue, setIssue] = useState<LocationIssue | null>(null)
  const [zip, setZip] = useState('')
  const wheelRef = useRef<WheelHandle>(null)
  const spinAfterDeal = useRef(false)

  const { theme, location, radiusMiles, wheelSize } = settings
  const update = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), [])

  useEffect(() => saveSettings(settings), [settings])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'zen' ? '#F3EEE3' : '#FFE3EF')
  }, [theme])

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
  useEffect(() => {
    if (!location) return
    let cancelled = false
    setLoad('loading')
    fetchNearby(location, milesToMeters(radiusMiles))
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
  }, [location, radiusMiles, reload])

  const parsed = useMemo(() => parseQuery(settings.query, drop), [settings.query, drop])
  const candidates = useMemo(
    () => applyFilter(all, parsed.filter).filter((p) => !vetoed.includes(p.id)),
    [all, parsed, vetoed],
  )

  // Deal a fresh wheel whenever the list of candidates changes.
  useEffect(() => {
    setWheel(sample(candidates, wheelSize))
  }, [candidates, wheelSize])

  const spin = useCallback(async () => {
    if (spinning || wheel.length === 0 || !wheelRef.current) return
    if (settings.sound) unlockSound()
    const index = pickWinner(wheel.length)
    const picked = wheel[index]
    setSpinning(true)
    await wheelRef.current.spin(index)
    setSpinning(false)
    setWinner(picked)
    setLastPick(picked.name)
    setReviewPlace(picked.name)
    if (settings.sound) playWin(theme)
    if (settings.haptics) navigator.vibrate?.([30, 60, 30])
    setSettings((s) => ({
      ...s,
      history: [{ name: picked.name, emoji: picked.emoji, at: Date.now() }, ...s.history].slice(0, HISTORY_LIMIT),
    }))
  }, [spinning, wheel, settings.sound, settings.haptics, theme])

  // "Spin again" removes the pick, deals a new wheel, then spins it.
  useEffect(() => {
    if (!spinAfterDeal.current || winner || spinning) return
    spinAfterDeal.current = false
    if (wheel.length > 0) {
      const timer = setTimeout(() => void spin(), 350)
      return () => clearTimeout(timer)
    }
  }, [wheel, winner, spinning, spin])

  const onTick = useCallback(
    (slow: boolean) => {
      if (settings.sound) playTick(theme)
      if (settings.haptics && slow) navigator.vibrate?.(6)
    },
    [settings.sound, settings.haptics, theme],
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
      setPlace({ ...pos, label: await labelFor(pos.lat, pos.lon) })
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
  const filtered = !isEmpty(parsed)
  const total = all.length
  const empty = load === 'ok' && wheel.length === 0

  let status: string
  let pose = karaIdle
  if (needsLocation) {
    status = 'Set your location to find food nearby.'
  } else if (load === 'loading' || load === 'idle') {
    status = 'Finding places near you…'
    pose = karaSleepy
  } else if (load === 'error') {
    status = "Couldn't get places from the map servers."
    pose = karaPout
  } else if (empty) {
    status = vetoed.length && candidates.length === 0 && applyFilter(all, parsed.filter).length > 0
      ? "You've turned down every place on the list."
      : filtered
        ? 'Nothing nearby matches that filter.'
        : `No fast food found within ${radiusMiles} mi.`
    pose = karaPout
  } else if (spinning) {
    status = theme === 'zen' ? 'Breathe in.' : 'Spinning…'
    pose = karaSpin
  } else {
    const shown = wheel.length
    status =
      candidates.length > shown
        ? `${shown} of ${candidates.length} places are on the wheel.`
        : `${shown} ${shown === 1 ? 'place' : 'places'} within ${radiusMiles} mi${filtered ? ' match your filter' : ''}.`
  }

  const canSpin = load === 'ok' && wheel.length > 0 && !spinning && !winner

  const reviewer = settings.wayneMode ? REVIEWERS.wayne : REVIEWERS.reviewbrah
  const youtubeKey = settings.youtubeKey || siteKey

  // With a key, find the channel's video about the chosen place and play it in the section.
  useEffect(() => {
    if (!youtubeKey || !reviewPlace) {
      setReview(null)
      return
    }
    let current = true
    setReview('loading')
    void findReview(reviewer, reviewPlace, youtubeKey).then((found) => {
      if (current) setReview(found)
    })
    return () => {
      current = false
    }
  }, [reviewer, reviewPlace, youtubeKey])
  const onWebAddress = window.location.protocol === 'https:' || window.location.protocol === 'http:'
  const reviewPlaces = wheel.map((p) => p.name).filter((name) => name !== lastPick)

  return (
    <div className="app">
      <header className="top">
        <h1 className="wordmark">
          {theme === 'zen' && <img className="wordmark-seal" src={sealUrl} alt="" />}
          <span>Wheel Meal</span>
        </h1>
        <div className="top-actions">
          <div className="mode-switch" role="radiogroup" aria-label="Mode">
            {(['anime', 'zen'] as const).map((m) => (
              <button key={m} role="radio" aria-checked={theme === m} className={theme === m ? 'on' : ''} onClick={() => update({ theme: m })}>
                {m === 'anime' ? 'Anime' : 'Zen'}
              </button>
            ))}
          </div>
          <button className="icon-btn" aria-label="Settings" onClick={() => setSheet('settings')}>
            {Icon.gear}
          </button>
        </div>
      </header>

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
      {(parsed.chips.length > 0 || parsed.unmatched.length > 0) && (
        <div className="chips">
          {parsed.chips.map((chip) => (
            <button key={chip.id} className={`chip chip-${chip.kind}`} onClick={() => setDrop((d) => [...d, chip.id])} disabled={spinning} aria-label={`Remove ${chip.label}`}>
              {chip.label}
              {Icon.close}
            </button>
          ))}
          {parsed.unmatched.length > 0 && <span className="unmatched">Not understood: {parsed.unmatched.join(', ')}</span>}
        </div>
      )}

      <main className="stage">
        <div className={'wheel-wrap' + (wheel.length === 0 ? ' is-empty' : '') + (load === 'loading' ? ' is-loading' : '')}>
          <Wheel ref={wheelRef} places={wheel} theme={theme} onTick={onTick} />
        </div>
      </main>

      <footer className="dock">
        {theme === 'anime' && <img className="kara" src={pose} alt="Kara, the hostess" />}
        <div className="dock-main">
          <p className="status" aria-live="polite">{status}</p>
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
            ) : (
              <>
                <button className="primary spin" onClick={() => void spin()} disabled={!canSpin}>
                  {theme === 'zen' ? 'Let Go' : 'Spin'}
                </button>
                {candidates.length > wheel.length && (
                  <button className="secondary" onClick={() => setWheel(sample(candidates, wheelSize))} disabled={!canSpin}>
                    Shuffle
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </footer>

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
      <section className="reviews" aria-label="Reviews">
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
        </div>
        <Toggle label="Wayne mode" value={settings.wayneMode} onChange={(v) => update({ wayneMode: v })} />
        {!youtubeKey ? (
          <div className="reviews-setup">
            <p className="reviews-note">To play a review of the pick here, add a YouTube key in Settings.</p>
            <button className="secondary" onClick={() => setSheet('settings')}>Add YouTube Key</button>
          </div>
        ) : !reviewPlace ? (
          <p className="reviews-note">Spin the wheel, or tap a place below, to play a review here.</p>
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
          <p className="reviews-note" aria-live="polite">
            {review.kind === 'none'
              ? `No review of ${reviewPlace} on this channel.`
              : review.kind === 'refused'
                ? 'YouTube turned the key down, or its daily allowance is used up. Check the key in Settings.'
                : 'YouTube could not be reached. Try again in a moment.'}
          </p>
        )}
        {youtubeKey && reviewPlace ? (
          <a className="reviews-pick" href={reviewSearchUrl(reviewer, reviewPlace)} target="_blank" rel="noopener noreferrer">
            More Reviews on YouTube
          </a>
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
        {total > 0 && load === 'ok' ? ` · ${total} found nearby` : ''}
      </p>

      {winner && (
        <div className="backdrop result-backdrop">
          <section className="result" role="dialog" aria-modal="true" aria-label="The pick">
            {theme === 'anime' ? (
              <div className="result-art" aria-hidden="true">
                <img className="burst" src={burstUrl} alt="" />
                <img className="result-kara" src={karaCheer} alt="" />
              </div>
            ) : (
              <img className="result-seal" src={sealUrl} alt="" />
            )}
            <p className="result-kicker">{theme === 'zen' ? 'The wheel settled on' : 'The wheel picked'}</p>
            <h2 className="result-name">{winner.name}</h2>
            <p className="result-meta">
              <span>{winner.emoji} {winner.categoryLabel}</span>
              <span>{formatDistance(winner.distanceM)}</span>
              <span className={winner.openNow === false ? 'warn' : ''}>{openText(winner.openNow)}</span>
              <span>{deliveryText(winner.delivery)}</span>
            </p>
            {(winner.address || winner.locationsNearby > 1) && (
              <p className="result-sub">
                {[winner.address, winner.locationsNearby > 1 ? `${winner.locationsNearby} locations nearby, this is the closest` : '']
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
            <a className="primary link" href={winner.links.doordash} target="_blank" rel="noopener noreferrer">Open in DoorDash</a>
            <div className="result-links">
              <a href={winner.links.ubereats} target="_blank" rel="noopener noreferrer">Uber Eats</a>
              <a href={winner.links.grubhub} target="_blank" rel="noopener noreferrer">Grubhub</a>
              <a href={winner.links.maps} target="_blank" rel="noopener noreferrer">Directions</a>
              {winner.links.website && <a href={winner.links.website} target="_blank" rel="noopener noreferrer">Website</a>}
              <a href={reviewSearchUrl(reviewer, winner.name)} target="_blank" rel="noopener noreferrer">{reviewer.name}'s Reviews</a>
            </div>
            <div className="result-actions">
              <button className="secondary" onClick={spinAgain}>Not This One, Spin Again</button>
              <button className="secondary" onClick={() => setWinner(null)}>Done</button>
            </div>
          </section>
        </div>
      )}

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
          <Segmented label="Mode" value={theme} options={['anime', 'zen'] as const} text={(v) => (v === 'anime' ? 'Anime' : 'Zen')} onChange={(v) => update({ theme: v })} />
          <Segmented label="Places on the wheel" value={wheelSize} options={WHEEL_SIZES} onChange={(v) => update({ wheelSize: v })} />
          <Segmented label="Search radius" value={radiusMiles} options={RADIUS_CHOICES} text={(v) => `${v} mi`} onChange={(v) => update({ radiusMiles: v })} />
          <Toggle label="Sound" value={settings.sound} onChange={(v) => update({ sound: v })} />
          <Toggle label="Vibration" value={settings.haptics} onChange={(v) => update({ haptics: v })} />
          <div className="field">
            <label className="field-label" htmlFor="youtube-key">YouTube key</label>
            <div className="zip">
              <input
                id="youtube-key"
                type="text"
                inputMode="text"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="Optional"
                value={settings.youtubeKey}
                onChange={(e) => update({ youtubeKey: e.target.value.trim() })}
              />
            </div>
            <p className="fineprint">
              {siteKey
                ? 'This site already has a key for the review player. A key typed here is used instead; it stays in this browser and goes only to Google.'
                : 'With a YouTube Data API key, a review of the pick plays in the reviews section. The key stays in this browser and goes only to Google.'}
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
