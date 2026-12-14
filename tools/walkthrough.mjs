#!/usr/bin/env node
// Opens the built app in headless Chromium, with the map services replaced by sample answers,
// walks through it and saves screenshots. Used where the real map services cannot be reached.
// usage: node walkthrough.mjs <dist/index.html> <out-dir>
import chromium from '@sparticuz/chromium'
import { chromium as pw } from 'playwright-core'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const [src, outDir] = process.argv.slice(2)
const SAMPLE = [
  ["McDonald's", 'burger', 39.1702, -89.7671, '24/7'], ['Taco Bell', 'mexican', 39.1689, -89.7664, 'Mo-Su 07:00-02:00'],
  ['In-N-Out Burger', 'burger', 39.1211, -89.7702, 'Mo-Su 10:30-01:00'], ["Raising Cane's", 'chicken', 39.1836, -89.7669, 'Mo-Su 09:30-24:00'],
  ['Chick-fil-A', 'chicken', 39.1219, -89.7711, 'Mo-Sa 06:30-22:00'], ['Panda Express', 'chinese', 39.1228, -89.7688, 'Mo-Su 10:00-21:30'],
  ["Wendy's", 'burger', 39.1741, -89.7668, ''], ['Jack in the Box', 'burger', 39.1647, -89.7661, '24/7'],
  ['Del Taco', 'mexican', 39.1777, -89.7672, '24/7'], ["Domino's", 'pizza', 39.1669, -89.7559, 'Mo-Su 10:00-24:00'],
  ['Little Caesars', 'pizza', 39.1811, -89.7525, 'Mo-Su 11:00-22:00'], ['Subway', 'sandwich', 39.1634, -89.7667, 'Mo-Su 08:00-21:00'],
  ['Port of Subs', 'sandwich', 39.1722, -89.7538, ''], ["Jimmy John's", 'sandwich', 39.1239, -89.7694, 'Mo-Su 10:30-22:00'],
  ['Popeyes', 'chicken', 39.1858, -89.7668, ''], ['KFC', 'chicken', 39.1765, -89.7669, 'Mo-Su 10:30-22:00'],
  ['Wienerschnitzel', 'hot_dog', 39.1713, -89.7541, 'Mo-Su 10:00-22:00'], ['Dutch Bros', 'coffee_shop', 39.1694, -89.7669, ''],
  ['Baskin-Robbins', 'ice_cream', 39.1651, -89.7548, 'Mo-Su 11:00-22:00'], ['Chipotle', 'mexican', 39.1233, -89.7681, 'Mo-Su 10:45-22:00'],
  ['Corner Teriyaki', 'japanese', 39.1601, -89.7655, 'Mo-Sa 11:00-20:00'], ["Carl's Jr.", 'burger', 39.1795, -89.7673, ''],
  ['Mom & Pop’s Diner', 'american', 39.1642, -89.7669, 'Mo-Su 07:00-14:00'],
]
const elements = SAMPLE.map(([name, cuisine, lat, lon, hours], i) => ({
  type: 'node', id: 1000 + i, lat, lon,
  tags: { amenity: 'fast_food', name, cuisine, ...(i < 20 ? { brand: name } : {}), ...(hours ? { opening_hours: hours } : {}) },
}))

// The reviewer must show whole: inside the window, not cut by anything, and clear of what it stands beside.
async function reviewerWhole(pg, where, errors) {
  const found = await pg.evaluate(() => {
    const img = document.querySelector('.reviews-tab img')
    if (!img) return null
    const cs = getComputedStyle(img)
    if (cs.animationName !== 'none' && img.getAnimations().some((a) => a.playState === 'running')) return 'moving'
    const r = img.getBoundingClientRect()
    // The figure fills the middle of its picture: about 70% of the width and from 10% to 94% of the height.
    const fig = { left: r.left + r.width * 0.14, right: r.right - r.width * 0.14, top: r.top + r.height * 0.1, bottom: r.bottom - r.height * 0.06 }
    const problems = []
    if (r.width < 50 || r.height < 56) problems.push('is only ' + Math.round(r.width) + ' by ' + Math.round(r.height))
    if (fig.left < 0 || fig.right > window.innerWidth || fig.top < 0) problems.push('reaches past the window')
    for (let el = img.parentElement; el && el !== document.body; el = el.parentElement) {
      const o = getComputedStyle(el)
      if (!/visible/.test(o.overflowX + o.overflowY) || /hidden|clip|auto|scroll/.test(o.overflowX + ' ' + o.overflowY)) {
        const b = el.getBoundingClientRect()
        if (/hidden|clip|auto|scroll/.test(o.overflowX + ' ' + o.overflowY) && (fig.left < b.left - 1 || fig.right > b.right + 1 || fig.top < b.top - 1 || fig.bottom > b.bottom + 1)) problems.push('is cut by ' + el.className)
      }
    }
    const hits = (sel, what) => {
      for (const el of document.querySelectorAll(sel)) {
        const b = el.getBoundingClientRect()
        if (b.width && fig.left < b.right - 1 && b.left < fig.right - 1 && fig.top < b.bottom - 1 && b.top < fig.bottom - 1) problems.push('covers ' + what + ' "' + (el.textContent || '').trim().slice(0, 24) + '"')
      }
    }
    hits('.plinko-slot text', 'the slot name')
    hits('.pick-name span, .pick-kicker, .pick-meta, .dock-actions button, .picker-switch, .result-links a, .result-links button', 'the text')
    return problems.join('; ')
  })
  if (found === null) errors.push(where + ': the reviewer is not on the page')
  else if (found && found !== 'moving') errors.push(where + ': the reviewer ' + found)
}

// The burst behind a pick: no box of the layout may cut it, it sits on the wheel's centre, and where
// the window has room for the whole ring it stays inside the window.
async function burstWhole(pg, where, errors) {
  const found = await pg.evaluate(() => {
    const rays = document.querySelector('.fx-rays')
    if (!rays) return null
    const fx = rays.parentElement
    const box = rays.getBoundingClientRect()
    const wheel = document.querySelector('.wheel-wrap').getBoundingClientRect()
    const cx = box.left + box.width / 2
    const radius = rays.offsetWidth / 2
    const wheelRadius = Math.max(wheel.width, wheel.height) / 2
    const room = Math.min(cx, window.innerWidth - cx)
    const problems = []
    for (let el = fx; el && el.id !== 'root'; el = el.parentElement) {
      const o = getComputedStyle(el)
      if (o.overflowX !== 'visible' || o.overflowY !== 'visible') problems.push('is cut by ' + (el.className || el.tagName))
    }
    if (Math.abs(cx - (wheel.left + wheel.width / 2)) > 2) problems.push('is off the wheel\'s centre')
    if (room >= wheelRadius * 1.3 && radius > room + 1) problems.push('runs ' + Math.round(radius - room) + 'px past the side of the window')
    if (radius < wheelRadius * 1.15) problems.push('is hidden behind the wheel')
    return problems.join('; ')
  })
  if (found) errors.push(where + ': the burst ' + found)
  return found
}

const browser = await pw.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true })
const errors = []
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  await ctx.route(/^https?:\/\//, (route) => {
    const url = route.request().url()
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })
    if (url.includes('zippopotam')) return json({ places: [{ 'place name': 'Litchfield', 'state abbreviation': 'IL', latitude: '39.1638', longitude: '-89.7674' }] })
    if (url.includes('/interpreter')) return json({ elements })
    // Opened as a file the app has no key, so it must not ask YouTube's API anything.
    errors.push('unexpected request: ' + url)
    return route.abort()
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()))
  const shot = async (name) => {
    await page.screenshot({ path: path.join(outDir, name + '.png') })
    if (/pick|wheel|says|board|places/.test(name) && !/settings|location/.test(name)) await reviewerWhole(page, name, errors)
  }

  await page.goto(pathToFileURL(path.resolve(src)).href)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  await shot('01-anime-location')
  if ((await page.evaluate(() => document.documentElement.dataset.skin)) !== 'drivein') errors.push('a first visit should open in the Drive-In theme')
  await page.getByLabel('Zip code').fill('62056')
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('button', { name: 'Spin', exact: true }).waitFor()
  await page.waitForTimeout(600)
  await shot('02-anime-wheel')
  await page.getByLabel('Filter in plain words').fill('chicken or tacos, no taco bell, within 2 miles')
  await page.waitForTimeout(900)
  await shot('03-anime-filter')
  // Cuisines: one the map has nearby, one food type, and one the map has no place for.
  const chipText = async () => (await page.locator('.chips .chip').allInnerTexts()).map((t) => t.trim()).join(' | ')
  const noteText = async () => (await page.locator('.filter-notes p').allInnerTexts()).join(' | ')
  await page.getByLabel('Filter in plain words').fill('No Chinese or Mexican or Ethiopian')
  await page.waitForTimeout(900)
  if ((await chipText()) !== 'No Mexican | No Chinese | No Ethiopian') errors.push('cuisine chips are wrong: ' + (await chipText()))
  if ((await noteText()) !== 'The map has no Ethiopian places within 3 mi.') errors.push('the note for a cuisine with no place nearby is wrong: ' + (await noteText()))
  if (!(await page.getByText('10 of 19 places are on the wheel.').count())) errors.push('No Chinese or Mexican should leave 19 of 23 places')
  await shot('03b-anime-filter-cuisines')
  await page.getByLabel('Filter in plain words').fill('japanese or american, zorblax')
  await page.waitForTimeout(900)
  if ((await chipText()) !== 'Japanese | American') errors.push('cuisine chips are wrong: ' + (await chipText()))
  if (!(await noteText()).startsWith('Skipped “zorblax”.')) errors.push('an unknown word should be named as skipped: ' + (await noteText()))
  if (!(await page.getByText('2 places within 3 mi match your filter.').count())) errors.push('Japanese or American should leave 2 places')
  if (await page.getByText('Not understood').count()) errors.push('the old "Not understood" wording is still shown')
  await shot('03c-anime-filter-skipped')
  await page.getByLabel('Clear filter').click()
  await page.waitForTimeout(700)
  await page.getByRole('button', { name: 'Spin', exact: true }).click()
  await page.waitForTimeout(1500)
  await shot('04-anime-spinning')
  await page.getByText('The wheel picked').waitFor({ timeout: 15000 })
  await page.waitForTimeout(900)
  await shot('05-anime-pick-in-place')
  const picked = await page.locator('.pick-name').innerText()
  console.log('picked:', picked, '| wheel transform:', await page.evaluate(() => document.querySelector('.wheel g')?.getAttribute('transform')))
  if (await page.getByText(/doordash/i).count()) errors.push('DoorDash is still mentioned after a pick')
  // The reviewer pops out with a line that names the pick; a tap on it opens the reviews panel.
  const said = await page.locator('.reviewer-say').innerText().catch(() => '')
  console.log('reviewer says:', said.replace(/\n/g, ' | '))
  if (!said.includes('Reviewbrah') || !said.includes(picked)) errors.push('the reviewer did not speak about the pick')
  await page.waitForTimeout(700)
  await shot('05b-anime-reviewer-says')
  await page.locator('.reviewer-say').click()
  await page.waitForTimeout(500)
  if (!(await page.locator('#reviews-panel.open').count())) errors.push('a tap on the reviewer\'s bubble did not open the reviews')
  if (await page.locator('.reviewer-say').count()) errors.push('the bubble stayed while the reviews were open')
  await page.getByRole('button', { name: 'Close reviews' }).click()
  await page.waitForTimeout(400)
  if ((await page.getByRole('radiogroup', { name: 'Theme' }).count()) !== 0) errors.push('the theme choice should not be on the main screen')
  if (await page.getByRole('radiogroup', { name: 'Mode' }).count()) errors.push('the old mode switch is still on the main screen')
  // The pick is shown in place: nothing modal, nothing covering the page, the effect behind the wheel.
  if (await page.locator('[role="dialog"]').count()) errors.push('a dialog is open after the spin')
  if (await page.locator('.backdrop').count()) errors.push('a backdrop covers the page after the spin')
  if (!(await page.locator('.stage-fx').count())) errors.push('no background effect after the spin')
  const fxZ = await page.evaluate(() => getComputedStyle(document.querySelector('.stage-fx')).zIndex + ' ' + getComputedStyle(document.querySelector('.stage-fx')).pointerEvents)
  if (fxZ !== '-1 none') errors.push('the effect is not behind the page: ' + fxZ)
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) errors.push('the page scrolls sideways')
  if (await page.evaluate(() => window.scrollY) !== 0) errors.push('the page scrolled after the spin')

  // Reviews: closed by default, the chibi sticking out of the edge opens the panel.
  const panel = page.locator('#reviews-panel')
  if (await panel.isVisible()) errors.push('the reviews panel is open before the chibi is tapped')
  await page.getByRole('button', { name: "Open Reviewbrah's reviews" }).click()
  await page.waitForTimeout(500)
  if (!(await panel.isVisible())) errors.push('the reviews panel did not open')
  await shot('06-anime-reviews-panel')
  await page.getByRole('switch', { name: 'Wayne mode' }).click()
  await page.waitForTimeout(300)
  await shot('07-anime-reviews-wayne')
  console.log('review link:', await page.locator('.reviews-pick').getAttribute('href'))
  console.log('newest link:', await page.locator('.reviews-newest').getAttribute('href'))
  if (await page.getByText('YouTube key').count()) errors.push('the reviews panel still mentions a YouTube key')
  await page.getByRole('button', { name: 'Close reviews' }).click()
  await page.waitForTimeout(500)
  if (await panel.isVisible()) errors.push('the reviews panel did not close')
  await page.getByRole('button', { name: "Open Wayne Dang's reviews" }).waitFor()
  await shot('08-anime-wayne-tab')
  await page.getByRole('button', { name: "Open Wayne Dang's reviews" }).click()
  await page.waitForTimeout(400)
  await page.mouse.click(20, 300) // a tap outside the panel closes it
  await page.waitForTimeout(500)
  if (await panel.isVisible()) errors.push('a tap outside did not close the reviews panel')

  // Spin Again takes the pick off the wheel and spins.
  await page.getByRole('button', { name: 'Spin Again' }).click()
  await page.waitForTimeout(1200)
  await page.getByText('The wheel picked').waitFor({ timeout: 20000 })
  const pickedAgain = await page.locator('.pick-name').innerText()
  console.log('picked again:', pickedAgain)
  if (pickedAgain === picked) errors.push('Spin Again landed on the place that was turned down')

  // Settings: no key box, and the wheel takes any number of places.
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.waitForTimeout(500)
  if (await page.getByText('YouTube key').count()) errors.push('Settings still has a YouTube key box')
  if ((await page.getByRole('radiogroup', { name: 'Theme' }).count()) !== 1) errors.push('Settings has no theme picker')
  if ((await page.getByRole('radio').filter({ has: page.locator('.theme-name') }).count()) !== 6) errors.push('the theme picker should offer six themes')
  // The reviewer's drawing can be turned off, and comes back.
  const chibiSwitch = page.getByRole('switch', { name: 'Reviewer chibi' })
  if ((await chibiSwitch.count()) !== 1) errors.push('Settings has no switch for the reviewer chibi')
  else {
    await chibiSwitch.click()
    await page.waitForTimeout(300)
    if (await page.locator('.reviewer, .reviews-tab, .reviewer-say, .reviewer-caption').count()) errors.push('the reviewer is still on the page after being turned off')
    await page.getByRole('button', { name: 'Close' }).click()
    await page.waitForTimeout(400)
    await page.screenshot({ path: path.join(outDir, '09b-anime-no-reviewer.png') })
    if (!(await page.locator('.result-links button').count())) errors.push('the review link under a pick should stay when the chibi is off')
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.waitForTimeout(400)
    await chibiSwitch.click()
    await page.waitForTimeout(300)
    if ((await page.locator('.reviews-tab').count()) !== 1) errors.push('the reviewer did not come back when turned on')
  }
  await page.getByLabel('Places on the wheel').fill('17')
  await page.waitForTimeout(300)
  await shot('09-anime-settings')
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByText('17 of 22 places are on the wheel.').waitFor({ timeout: 5000 })
  await shot('10-anime-17-places')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'All', exact: true }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByText('22 places within 3 mi.').waitFor({ timeout: 5000 })
  // The DoorDash switch keeps the wheel to chains DoorDash carries and places the map links to DoorDash.
  {
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.waitForTimeout(400)
    const ddSwitch = page.getByRole('switch', { name: 'Only places on DoorDash' })
    if ((await ddSwitch.count()) !== 1) errors.push('Settings has no DoorDash switch')
    else {
      if ((await ddSwitch.getAttribute('aria-checked')) !== 'false') errors.push('the DoorDash switch should start off')
      await ddSwitch.click()
      await page.waitForTimeout(300)
      await ddSwitch.scrollIntoViewIfNeeded()
      await shot('10b-doordash-switch')
      await page.getByRole('button', { name: 'Close' }).click()
      await page.waitForTimeout(500)
      const status = (await page.locator('.status-line, [class*="status"]').allInnerTexts()).join(' | ')
      const m = status.match(/(\d+) places on DoorDash within 3 mi\./)
      if (!m) errors.push('DoorDash on: status should count places on DoorDash, got: ' + status)
      // Domino's, Dutch Bros, the teriyaki shop and the diner have no sign of DoorDash.
      else if (Number(m[1]) !== 18) errors.push('DoorDash on: expected 18 places, got ' + m[1])
      const onWheel = await page.locator('main').innerText()
      if (/Domino|Dutch Bros|Corner Teriyaki|Diner/.test(onWheel)) errors.push('DoorDash on: a place with no sign of DoorDash is on the wheel')
      if ((await page.getByRole('button', { name: 'Show places that may not be on DoorDash' }).count()) !== 1) errors.push('DoorDash on: no On DoorDash chip')
      await shot('10c-doordash-on')
      await page.getByRole('button', { name: 'Show places that may not be on DoorDash' }).click()
      await page.getByText('22 places within 3 mi.').waitFor({ timeout: 5000 })
    }
  }
  await shot('11-anime-all-places')

  // Every theme, on a phone: the wheel, the pick, and nothing scrolling sideways.
  const setTheme = async (pg, name) => {
    await pg.getByRole('button', { name: 'Settings' }).click()
    await pg.getByRole('radio', { name: new RegExp('^' + name) }).click()
    await pg.waitForTimeout(250)
  }
  for (const [name, id] of [['Pastel', 'pastel'], ['Midnight', 'midnight'], ['City Pop', 'citypop'], ['Drive-In', 'drivein'], ['Minimal', 'minimal'], ['Classic', 'classic']]) {
    await setTheme(page, name)
    await shot('12-' + id + '-settings')
    await page.getByRole('button', { name: 'Close' }).click()
    await page.waitForTimeout(700)
    if ((await page.evaluate(() => document.documentElement.dataset.skin)) !== id) errors.push('choosing ' + name + ' did not set the theme')
    await page.getByRole('button', { name: /^Spin( Again)?$/ }).click()
    await page.waitForTimeout(1300)
    await shot('13-' + id + '-spinning')
    await page.getByText('The wheel picked').waitFor({ timeout: 20000 })
    await page.waitForTimeout(1400)
    await shot('13-' + id + '-pick')
    await burstWhole(page, name + ' on a phone', errors)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    if (over > 0) errors.push(name + ' on a phone scrolls sideways by ' + over + 'px')
    // Kara is in every theme, in that theme's outfit, and her picture loads.
    const kara = await page.evaluate(() => { const k = document.querySelector('img.kara'); return k ? k.naturalWidth : -1 })
    if (kara <= 0) errors.push(name + ': Kara is missing or her picture did not load')
    if (id === 'minimal') {
      await page.getByRole('button', { name: "Open Wayne Dang's reviews" }).click()
      await page.waitForTimeout(500)
      await shot('14-minimal-reviews-panel')
      await page.getByRole('button', { name: 'Close reviews' }).click()
    }
  }
  // Safari on iOS fills the strips under its bars from fixed layers, so the page background must not be one.
  const fixedBg = await page.evaluate(() => ['.app', 'body', 'html'].flatMap((sel) => ['::before', '::after'].map((ps) => [sel + ps, getComputedStyle(document.querySelector(sel), ps).position])).filter(([, pos]) => pos === 'fixed').map(([n]) => n))
  if (fixedBg.length) errors.push('a fixed layer is back in the page background: ' + fixedBg.join(', '))
  if ((await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgba(0, 0, 0, 0)') errors.push('the body has no background colour')
  if ((await page.locator('.edge').count()) !== 2) errors.push('the two edge strips for Safari are missing')
  // Plinko: the other way to pick. Same places, a ball through the pegs, the slot is the pick.
  const way = page.getByRole('radiogroup', { name: 'Way to pick' })
  if ((await way.count()) !== 1) errors.push('no switch between the wheel and Plinko')
  await way.getByRole('radio', { name: 'Plinko' }).click()
  await page.waitForTimeout(500)
  if (!(await page.locator('svg.plinko').count())) errors.push('choosing Plinko did not show the board')
  if ((await page.locator('.plinko-slot').count()) !== 8) errors.push('the Plinko board should have 8 slots when more than 8 places are in play')
  if (await page.locator('.pick-name').count()) errors.push('the wheel\'s pick stayed on screen after the switch to Plinko')
  await page.getByText(/Each drop puts 8 of \d+ places on the board\./).waitFor({ timeout: 5000 })
  await shot('14b-plinko-board')
  await page.getByRole('button', { name: /^Drop( Again)?$/ }).click()
  await page.waitForTimeout(1500)
  await shot('14c-plinko-dropping')
  await page.getByText('The ball picked').waitFor({ timeout: 20000 })
  await page.waitForTimeout(900)
  await shot('14d-plinko-pick')
  const dropped = await page.locator('.pick-name').innerText()
  console.log('plinko picked:', dropped)
  const litName = await page.locator('.plinko-slot.lit').getAttribute('data-name')
  if (litName !== dropped) errors.push('the lit slot (' + litName + ') is not the pick (' + dropped + ')')
  const ballIn = await page.evaluate(() => {
    const b = document.querySelector('.plinko-ball').getBoundingClientRect(), s = document.querySelector('.plinko-slot.lit rect').getBoundingClientRect()
    return b.left >= s.left - 1 && b.right <= s.right + 1 && b.bottom <= s.bottom + 1 && b.top >= s.top
  })
  if (!ballIn) errors.push('the ball did not come to rest inside the lit slot')
  const saidDrop = await page.locator('.reviewer-say').innerText().catch(() => '')
  if (!saidDrop.includes(dropped)) errors.push('the reviewer did not speak about the Plinko pick')
  if ((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) > 0) errors.push('Plinko on a phone scrolls sideways')
  await page.getByRole('button', { name: 'Drop Again' }).click()
  await page.waitForTimeout(1200)
  await page.getByText('The ball picked').waitFor({ timeout: 20000 })
  const droppedAgain = await page.locator('.pick-name').innerText()
  if (droppedAgain === dropped) errors.push('Drop Again landed on the place that was turned down')
  for (const [name] of [['Midnight'], ['Minimal']]) {
    await setTheme(page, name)
    await page.getByRole('button', { name: 'Close' }).click()
    await page.waitForTimeout(600)
    await page.getByRole('button', { name: /^Drop( Again)?$/ }).click()
    await page.waitForTimeout(1200)
    await page.getByText('The ball picked').waitFor({ timeout: 20000 })
    await page.waitForTimeout(900)
    await shot('14e-plinko-' + name.toLowerCase() + '-pick')
  }
  // The choice is kept, and the wheel comes back when it is chosen again.
  if (!/"picker":"plinko"/.test(await page.evaluate(() => localStorage.getItem('wheel-meal:settings:v1')))) errors.push('the Plinko choice was not saved')
  await way.getByRole('radio', { name: 'Wheel' }).click()
  await page.waitForTimeout(400)
  if (await page.locator('svg.plinko').count()) errors.push('choosing the wheel did not bring the wheel back')
  await page.getByRole('button', { name: /^Spin( Again)?$/ }).waitFor()
  const saved = await page.evaluate(() => localStorage.getItem('wheel-meal:settings:v1'))
  console.log('saved settings:', saved)
  if (/youtubeKey/.test(saved)) errors.push('a YouTube key field is still saved')

  await ctx.close()

  // A big wheel: 180 made-up places, all on the wheel.
  const big = Array.from({ length: 180 }, (_, i) => ({
    type: 'node', id: 5000 + i, lat: 39.15 + (i % 15) * 0.002, lon: -89.78 + Math.floor(i / 15) * 0.002,
    tags: { amenity: i % 3 ? 'restaurant' : 'fast_food', name: 'Place Number ' + (i + 1), cuisine: ['pizza', 'burger', 'mexican', 'thai'][i % 4], ...(i % 3 ? { delivery: 'yes' } : {}) },
  }))
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  await ctx2.route(/^https?:\/\//, (route) => {
    const url = route.request().url()
    if (url.includes('/interpreter')) return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ elements: big }) })
    errors.push('unexpected request: ' + url)
    return route.abort()
  })
  await ctx2.addInitScript(() => {
    // Record every vibration the page asks for, since a test browser has no motor.
    window.__buzz = []
    Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: (p) => (window.__buzz.push([performance.now(), p]), true) })
    localStorage.setItem('wheel-meal:settings:v1', JSON.stringify({ wheelSize: 0, sound: false, location: { lat: 39.1638, lon: -89.7674, label: 'Litchfield, IL 62056' }, theme: 'anime', youtubeKey: 'OLD-KEY-FROM-AN-EARLIER-VERSION' }))
  })
  const page2 = await ctx2.newPage()
  page2.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  await page2.goto(pathToFileURL(path.resolve(src)).href)
  await page2.getByText('180 places within 3 mi.').waitFor({ timeout: 10000 })
  if ((await page2.evaluate(() => document.documentElement.dataset.skin)) !== 'drivein') errors.push('a saved Anime mode should open as the default theme, Drive-In')
  await page2.evaluate(() => document.fonts.ready)
  await page2.waitForTimeout(500)
  await page2.screenshot({ path: path.join(outDir, '15-anime-180-places.png') })
  await page2.getByRole('button', { name: 'Spin', exact: true }).click()
  await page2.getByText('The wheel picked').waitFor({ timeout: 20000 })
  await page2.waitForTimeout(600)
  await page2.screenshot({ path: path.join(outDir, '16-anime-180-pick.png') })
  console.log('big wheel pick:', await page2.locator('.pick-name').innerText())
  // Vibration: from the tap to the stop, as separate ticks, with a longer pattern on the pick.
  const buzzes = await page2.evaluate(() => window.__buzz)
  const ticks = buzzes.filter(([, p]) => typeof p === 'number')
  const gaps = ticks.slice(1).map(([t], i) => t - ticks[i][0])
  const span = ticks[ticks.length - 1][0] - ticks[0][0]
  console.log('vibration: ticks', ticks.length, '| span ms', Math.round(span), '| shortest gap ms', Math.round(Math.min(...gaps)), '| longest gap ms', Math.round(Math.max(...gaps)), '| last', JSON.stringify(buzzes[buzzes.length - 1][1]))
  if (ticks.length < 25) errors.push('too few vibration ticks during the spin')
  if (span < 3500) errors.push('vibration did not last the whole spin')
  if (Math.min(...gaps) < 55) errors.push('vibration ticks run together')
  if (Math.max(...gaps) > 700) errors.push('a long silent stretch in the vibration')
  if (!Array.isArray(buzzes[buzzes.length - 1][1])) errors.push('no stronger buzz on the pick')
  // Plinko with 180 places: 8 of them a drop, the vibration ticks on each peg.
  await page2.evaluate(() => { window.__buzz = [] })
  await page2.getByRole('radiogroup', { name: 'Way to pick' }).getByRole('radio', { name: 'Plinko' }).click()
  await page2.getByText('Each drop puts 8 of 180 places on the board.').waitFor({ timeout: 5000 })
  await page2.getByRole('button', { name: /^Drop( Again)?$/ }).click()
  await page2.getByText('The ball picked').waitFor({ timeout: 20000 })
  await page2.waitForTimeout(700)
  await page2.screenshot({ path: path.join(outDir, '16b-plinko-180-pick.png') })
  const drops = await page2.evaluate(() => window.__buzz)
  const pegTicks = drops.filter(([, p]) => typeof p === 'number')
  console.log('plinko vibration: ticks', pegTicks.length, '| last', JSON.stringify(drops[drops.length - 1]?.[1]))
  if (pegTicks.length < 8) errors.push('too few vibration ticks during the drop')
  if (!Array.isArray(drops[drops.length - 1]?.[1])) errors.push('no stronger buzz on the Plinko pick')
  const saved2 = await page2.evaluate(() => localStorage.getItem('wheel-meal:settings:v1'))
  if (/OLD-KEY/.test(saved2)) errors.push('a key typed in an earlier version is still saved')

  // A desktop window: the wheel on the left, the rest beside it, nothing scrolling sideways.
  for (const [w, h] of [[1280, 800], [1920, 1080], [900, 700]]) {
    const ctx3 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
    await ctx3.route(/^https?:\/\//, (route) => {
      const url = route.request().url()
      if (url.includes('/interpreter')) return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ elements }) })
      if (url.includes('googleapis.com/youtube')) errors.push('YouTube was asked without a key')
      if (url.includes('youtube')) return route.abort()
      errors.push('unexpected request: ' + url)
      return route.abort()
    })
    // The widest window starts from a saved Zen mode, which should open as the Minimal theme.
    await ctx3.addInitScript((old) => {
      localStorage.setItem('wheel-meal:settings:v1', JSON.stringify({ wheelSize: 12, sound: false, location: { lat: 39.1638, lon: -89.7674, label: 'Litchfield, IL 62056' }, ...(old ? { theme: 'zen' } : {}) }))
    }, w === 1920)
    const page3 = await ctx3.newPage()
    page3.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
    const tag = 'desktop-' + w
    const wide = async (what) => {
      const over = await page3.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      if (over > 0) errors.push(tag + ' ' + what + ': the page scrolls sideways by ' + over + 'px')
      await burstWhole(page3, tag + ' ' + what, errors)
    }
    await page3.goto(pathToFileURL(path.resolve(src)).href)
    await page3.getByRole('button', { name: 'Spin', exact: true }).waitFor()
    await page3.evaluate(() => document.fonts.ready)
    if (w === 1920 && (await page3.evaluate(() => document.documentElement.dataset.skin)) !== 'minimal') errors.push('a saved Zen mode should open as the Minimal theme')
    await page3.waitForTimeout(600)
    await page3.screenshot({ path: path.join(outDir, '17-' + tag + '-anime.png') })
    await wide('wheel')
    const boxes = await page3.evaluate(() => {
      const r = (sel) => document.querySelector(sel).getBoundingClientRect()
      return { wheel: r('.wheel-wrap'), controls: r('.location'), spin: r('.primary.spin'), h: window.innerHeight, doc: document.documentElement.scrollHeight }
    })
    console.log(tag, 'wheel', Math.round(boxes.wheel.width), '| page height', boxes.doc, 'of', boxes.h)
    if (boxes.controls.left < boxes.wheel.right) errors.push(tag + ': the controls are not beside the wheel')
    if (boxes.spin.bottom > boxes.h) errors.push(tag + ': the Spin button is below the fold')
    await page3.getByRole('button', { name: 'Spin', exact: true }).click()
    await page3.getByText('The wheel picked').waitFor({ timeout: 20000 })
    await page3.waitForTimeout(400)
    await page3.screenshot({ path: path.join(outDir, '18-' + tag + '-anime-pick.png') })
    await wide('pick')
    await page3.locator('.reviewer-say:visible, .reviewer-caption:visible').first().waitFor({ timeout: 5000 })
    await page3.waitForTimeout(900)
    const clash = await page3.evaluate(() => {
      const a = [...document.querySelectorAll('.reviewer-say, .reviewer-caption')].map((el) => el.getBoundingClientRect()).find((r) => r.width > 0)
      if (a.left < 0 || a.right > window.innerWidth || a.top < 0 || a.bottom > window.innerHeight) return true
      return [...document.querySelectorAll('.side button:not(.reviews-tab):not(.reviewer-say):not(.reviewer-caption), .side a, .pick-name span, .pick-kicker, .pick-meta, .picker-switch, .filter, .location')].some((el) => { const b = el.getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom })
    })
    if (clash) errors.push(tag + ': the reviewer\'s bubble covers a button or leaves the window')
    await page3.screenshot({ path: path.join(outDir, '18b-' + tag + '-reviewer-says.png') })
    await reviewerWhole(page3, tag + ' pick', errors)
    const tall = await page3.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
    if (tall > 0) errors.push(tag + ' pick: the page is ' + tall + 'px taller than the window')
    if (w === 1280) {
      await page3.getByRole('button', { name: "Open Reviewbrah's reviews" }).click()
      await page3.waitForTimeout(600)
      await page3.screenshot({ path: path.join(outDir, '19-' + tag + '-anime-reviews.png') })
      await page3.getByRole('button', { name: 'Close reviews' }).click()
      await page3.getByRole('button', { name: 'Settings' }).click()
      await page3.waitForTimeout(500)
      await page3.screenshot({ path: path.join(outDir, '20-' + tag + '-anime-settings.png') })
      await page3.getByRole('button', { name: 'Close' }).click()
    }
    if (w !== 1920) {
      for (const [name, id] of [['Pastel', 'pastel'], ['Midnight', 'midnight'], ['City Pop', 'citypop'], ['Drive-In', 'drivein'], ['Minimal', 'minimal']]) {
        await page3.getByRole('button', { name: 'Settings' }).click()
        await page3.getByRole('radio', { name: new RegExp('^' + name) }).click()
        await page3.waitForTimeout(250)
        await page3.getByRole('button', { name: 'Close' }).click()
        await page3.waitForTimeout(900)
        await page3.screenshot({ path: path.join(outDir, '21-' + tag + '-' + id + '-pick.png') })
        await wide(name)
        await reviewerWhole(page3, tag + ' ' + name, errors)
      }
    }
    // Plinko on a desktop window: the pick must not make the page taller than the window.
    await page3.getByRole('radiogroup', { name: 'Way to pick' }).getByRole('radio', { name: 'Plinko' }).click()
    await page3.getByRole('button', { name: /^Drop( Again)?$/ }).click()
    await page3.getByText('The ball picked').waitFor({ timeout: 20000 })
    await page3.waitForTimeout(900)
    await page3.screenshot({ path: path.join(outDir, '22-' + tag + '-plinko-pick.png') })
    await wide('plinko pick')
    await reviewerWhole(page3, tag + ' plinko pick', errors)
    const tallP = await page3.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
    if (tallP > 0) errors.push(tag + ' plinko pick: the page is ' + tallP + 'px taller than the window')
    await ctx3.close()
  }

  // Widths between a phone and the wide layout, and the widest window in a theme with the burst.
  for (const [w, h] of [[430, 932], [500, 900], [700, 1000], [1920, 1080]]) {
    const ctx4 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
    await ctx4.route(/^https?:\/\//, (route) => {
      const url = route.request().url()
      if (url.includes('/interpreter')) return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ elements }) })
      return route.abort()
    })
    await ctx4.addInitScript(() => {
      localStorage.setItem('wheel-meal:settings:v1', JSON.stringify({ wheelSize: 12, sound: false, location: { lat: 39.1638, lon: -89.7674, label: 'Litchfield, IL 62056' } }))
    })
    const page4 = await ctx4.newPage()
    page4.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
    await page4.goto(pathToFileURL(path.resolve(src)).href)
    await page4.getByRole('button', { name: 'Spin', exact: true }).waitFor()
    await page4.evaluate(() => document.fonts.ready)
    for (const name of ['Drive-In', 'Classic']) {
      if (name !== 'Drive-In') {
        await page4.getByRole('button', { name: 'Settings' }).click()
        await page4.getByRole('radio', { name: new RegExp('^' + name) }).click()
        await page4.getByRole('button', { name: 'Close' }).click()
        await page4.waitForTimeout(500)
      }
      const before = await page4.evaluate(() => document.documentElement.scrollHeight)
      await page4.getByRole('button', { name: /^Spin( Again)?$/ }).click()
      await page4.getByText('The wheel picked').waitFor({ timeout: 20000 })
      await page4.waitForTimeout(1800)
      await page4.screenshot({ path: path.join(outDir, '23-burst-' + w + '-' + name.toLowerCase() + '.png') })
      const tag4 = name + ' at ' + w + ' wide'
      if ((await burstWhole(page4, tag4, errors)) === null) errors.push(tag4 + ': no burst behind the pick')
      const size = await page4.evaluate(() => ({ over: document.documentElement.scrollWidth - window.innerWidth, tall: document.documentElement.scrollHeight }))
      if (size.over > 0) errors.push(tag4 + ': the page scrolls sideways by ' + size.over + 'px')
      if (size.tall > Math.max(before, h) + 160) errors.push(tag4 + ': the burst made the page ' + (size.tall - before) + 'px longer')
    }
    await ctx4.close()
  }
} finally {
  await browser.close()
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
console.log('ok')
