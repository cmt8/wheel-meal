#!/usr/bin/env node
// Checks over http what the file walkthrough cannot: the screen shown when every map server
// fails, a built-in key read from config.json, and what the reviews panel does when YouTube stops
// answering part-way through. All outside answers are stand-ins.
// usage: node sitecheck.mjs <base url of a server for dist/> <out-dir>
import chromium from '@sparticuz/chromium'
import { chromium as pw } from 'playwright-core'
import path from 'node:path'

const [base, outDir] = process.argv.slice(2)
const browser = await pw.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true })
const problems = []
try {
  for (const mode of ['failure', 'sitekey', 'stall']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
    const searches = []
    const asked = []
    // In the stall run, YouTube answers the first page of the channel and then goes quiet.
    let quiet = mode === 'stall'
    await ctx.route(/^https?:\/\//, (route) => {
      const url = route.request().url()
      const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })
      if (url.startsWith(base)) {
        if (url.endsWith('/config.json') && mode !== 'failure') return json({ youtubeKey: 'STANDIN_KEY_for_this_test_0001' })
        return route.continue()
      }
      if (url.includes('zippopotam')) return json({ places: [{ 'place name': 'Litchfield', 'state abbreviation': 'IL', latitude: '39.1638', longitude: '-89.7674' }] })
      if (url.includes('/interpreter')) {
        const host = new URL(url).host
        asked.push(host + ' ' + route.request().method())
        if (mode !== 'failure') return json({ elements: [{ type: 'node', id: 1, lat: 39.17, lon: -89.767, tags: { amenity: 'fast_food', name: 'Taco Bell', brand: 'Taco Bell', cuisine: 'mexican' } }, { type: 'node', id: 2, lat: 39.171, lon: -89.767, tags: { amenity: 'fast_food', name: 'Corner Teriyaki', cuisine: 'japanese' } }] })
        if (host.includes('private.coffee')) return json({}, 504)
        if (host.includes('dresel')) return route.abort('failed')
        return json({ elements: [], remark: 'runtime error: Query timed out in "query" at line 3 after 21 seconds.' })
      }
      // The channel's list of uploads, in two pages. Only two titles name Taco Bell, and the first
      // of those is a short clip. Nothing names Corner Teriyaki, though one title is about teriyaki.
      if (url.startsWith('https://www.googleapis.com/youtube/v3/playlistItems')) {
        const q = new URL(url)
        searches.push('list ' + q.searchParams.get('key') + ' ' + q.searchParams.get('playlistId') + ' ' + (q.searchParams.get('pageToken') ?? 'first'))
        const item = (videoId, title) => ({ snippet: { title, resourceId: { videoId } } })
        // The other channel has one video of its own about Taco Bell.
        if (q.searchParams.get('playlistId') !== 'UUeR0n8d3ShTn_yrMhpwyE1Q') return json({ items: [item('WAYNEvid001', 'Taco Bell New Menu Tried')] })
        if (!q.searchParams.get('pageToken')) {
          return json({ nextPageToken: 'PAGE2', items: [item('TESTvideo03', 'Sample Pizza Chain Review'), item('TESTvideo02', 'Taco Bell Review in 30 Seconds'), item('TESTvideo04', 'The Best Teriyaki Bowl')] })
        }
        if (quiet) return undefined // never answered; the app has to give up by itself
        return json({ items: [item('TESTvideo05', 'Sample Hot Dog Stand Is Underrated'), item('TESTvideo01', 'Taco Bell Sample Menu Review')] })
      }
      if (url.startsWith('https://www.googleapis.com/youtube/v3/videos')) {
        const q = new URL(url)
        searches.push('details ' + q.searchParams.get('key') + ' ' + q.searchParams.get('id'))
        const lengths = { TESTvideo01: 'PT11M5S', TESTvideo02: 'PT30S' }
        return json({ items: q.searchParams.get('id').split(',').map((id) => ({ id, status: { embeddable: true, privacyStatus: 'public' }, contentDetails: { duration: lengths[id] ?? 'PT8M' } })) })
      }
      if (url.startsWith('https://www.googleapis.com/youtube/v3/')) problems.push('an unexpected YouTube request: ' + url.split('?')[0])
      if (url.includes('youtube-nocookie.com/embed/')) return route.fulfill({ status: 200, contentType: 'text/html', body: '<body>player stand-in</body>' })
      problems.push('unexpected request: ' + url)
      return route.abort()
    })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => problems.push('pageerror: ' + e.message))
    await page.goto(base)
    // An answer kept by the earlier search-based lookup, which the new lookup should clear away.
    await page.evaluate(() => localStorage.setItem('wheel-meal:reviews:v1', '{"old":{"at":1,"video":null}}'))
    await page.evaluate(() => document.fonts.ready)
    await page.getByLabel('Zip code').fill('62056')
    await page.getByRole('button', { name: 'Search' }).click()
    if (mode === 'failure') {
      await page.getByText('What each map server said:').waitFor({ timeout: 20000 })
      const lines = await page.locator('.lookup-details li').allTextContents()
      console.log('failure lines:', JSON.stringify(lines))
      console.log('asked:', JSON.stringify(asked))
      const want = ['overpass.private.coffee: HTTP 504', 'ovp.dresel.systems: network error', 'overpass-api.de: server ran out of time']
      if (JSON.stringify(lines) !== JSON.stringify(want)) problems.push('failure lines differ')
      if (/39\.|89\.|62056|Litchfield/.test(lines.join(' '))) problems.push('a location leaked into the details')
      await page.waitForTimeout(400)
      await page.screenshot({ path: path.join(outDir, 'lookup-failure.png') })
    } else if (mode === 'stall') {
      const open = () => page.getByRole('button', { name: "Reviewbrah's Review", exact: true }).click()
      const gaveUp = async (what, started) => {
        await page.locator('.reviews-retry').waitFor({ timeout: 25000 }).catch(() => problems.push('stall: ' + what + ' never ended with a reason and a way to try again'))
        const took = Date.now() - started
        const note = await page.locator('.reviews .reviews-note[aria-live]').first().innerText().catch(() => '')
        console.log('stall: ' + what + ' ended after ' + (took / 1000).toFixed(1) + ' s with: ' + note)
        if (note !== 'YouTube is answering slowly, so the search stopped.') problems.push('stall: the reason shown was "' + note + '"')
        if (took > 16000) problems.push('stall: ' + what + ' took ' + took + ' ms to end')
        if (await page.locator('.reviews-player iframe').count()) problems.push('stall: a video plays for a place no title names')
      }
      await page.getByRole('button', { name: 'Spin', exact: true }).click()
      await page.getByText('The wheel picked').waitFor({ timeout: 20000 })
      await page.waitForTimeout(400)
      if ((await page.locator('.pick-name').innerText()) === 'Taco Bell') {
        // What was read before YouTube went quiet still works: the Taco Bell title on the first page plays.
        await open()
        await page.locator('.reviews-player iframe').waitFor({ timeout: 8000 }).catch(() => problems.push('stall: a review already found did not play'))
        const early = await page.locator('.reviews-player iframe').getAttribute('src').catch(() => '')
        if (!String(early).endsWith('/embed/TESTvideo02')) problems.push('stall: the player has ' + early)
        console.log('stall: a review from the part already read plays')
        await page.getByRole('button', { name: 'Close reviews' }).click()
        await page.getByRole('button', { name: 'Spin Again' }).click()
        await page.getByText('The wheel picked').waitFor({ timeout: 20000 })
        await page.waitForTimeout(400)
      }
      if ((await page.locator('.pick-name').innerText()) !== 'Corner Teriyaki') problems.push('stall: the wheel did not reach Corner Teriyaki')
      let started = Date.now()
      await open()
      await gaveUp('the search', started)
      await page.screenshot({ path: path.join(outDir, 'review-panel-stalled.png') })
      started = Date.now()
      await page.locator('.reviews-retry').click()
      await page.getByText('Looking for a review of Corner Teriyaki.').waitFor({ timeout: 3000 }).catch(() => problems.push('stall: Try Again did not start a new search'))
      await gaveUp('a second try', started)
      // YouTube answers again. Try Again carries on from the second page and ends with a plain answer.
      quiet = false
      await page.locator('.reviews-retry').click()
      await page.getByText('No review of Corner Teriyaki on this channel.').waitFor({ timeout: 10000 }).catch(() => problems.push('stall: Try Again did not finish the search'))
      const firstPages = searches.filter((line) => line.endsWith(' first')).length
      if (firstPages !== 1) problems.push('stall: the first page was read ' + firstPages + ' times')
      console.log('stall: asked YouTube ' + searches.length + ' times')
    } else {
      await page.getByRole('button', { name: 'Spin', exact: true }).click()
      await page.getByText('The wheel picked').waitFor({ timeout: 20000 })
      const pick = await page.locator('.pick-name').innerText()
      await page.waitForTimeout(500)
      // The channel's titles are read in the background once places are on the wheel, so the panel
      // answers at once. Which video can play is asked only when the panel shows a place.
      if (searches.filter((line) => line.startsWith('list ')).length !== 2) problems.push('the channel list was not read ahead of the panel: ' + JSON.stringify(searches))
      if (searches.some((line) => line.startsWith('details '))) problems.push('a video was checked while the reviews panel was closed')
      const KEY = 'STANDIN_KEY_for_this_test_0001'
      const LIST = 'UUeR0n8d3ShTn_yrMhpwyE1Q'
      // A review plays only for the place a video title names. The other place gets no video at all.
      const checkPanel = async (place, round) => {
        await page.getByRole('button', { name: "Reviewbrah's Review", exact: true }).click()
        if (place === 'Taco Bell') {
          await page.getByText('Review of Taco Bell').waitFor({ timeout: 10000 })
          await page.locator('.reviews-player iframe').waitFor({ timeout: 5000 })
          const playing = await page.locator('.reviews-player iframe').getAttribute('src')
          if (!playing.endsWith('/embed/TESTvideo01')) problems.push('the player has ' + playing + ', not the full-length Taco Bell video')
          const title = await page.locator('.reviews-video-title').innerText()
          if (title !== 'Taco Bell Sample Menu Review') problems.push('the title under the player is "' + title + '"')
          if ((await page.locator('.reviews-pick').count()) !== 1) problems.push('the link to more reviews is missing beside a found review')
          // Switching Wayne mode with the panel open swaps the video for the other channel's own, and back.
          const plays = async (id, who) => {
            await page.locator('.reviews-player iframe[src$="/embed/' + id + '"]').waitFor({ timeout: 8000 }).catch(async () => problems.push(who + ' mode plays ' + (await page.locator('.reviews-player iframe').getAttribute('src').catch(() => 'nothing'))))
            const heading = await page.locator('.reviews h2').innerText()
            if (!heading.startsWith(who)) problems.push('the panel is headed "' + heading + '" in ' + who + ' mode')
          }
          await page.getByRole('switch', { name: 'Wayne mode' }).click()
          await plays('WAYNEvid001', 'Wayne Dang')
          await page.waitForTimeout(600)
          await plays('WAYNEvid001', 'Wayne Dang')
          await page.getByRole('switch', { name: 'Wayne mode' }).click()
          await plays('TESTvideo01', 'Reviewbrah')
          await page.waitForTimeout(600)
          await plays('TESTvideo01', 'Reviewbrah')
        } else {
          await page.getByText('No review of ' + place + ' on this channel.').waitFor({ timeout: 10000 })
          if (await page.locator('.reviews-player iframe').count()) problems.push('a video plays for ' + place + ', which no title names')
          if (await page.locator('.reviews-pick').count()) problems.push('a link to more reviews shows for a place with none')
        }
        const chips = await page.locator('.reviews-places button').allTextContents()
        console.log('round ' + round + ': ' + place + ', offered: ' + JSON.stringify(chips))
        if (chips.includes('Corner Teriyaki')) problems.push('a place with no review is offered in the list')
        if (round === 1 && place !== 'Taco Bell' && !chips.includes('Taco Bell')) problems.push('Taco Bell has a review but is not offered')
        await page.waitForTimeout(500)
        await page.screenshot({ path: path.join(outDir, 'review-panel-' + (place === 'Taco Bell' ? 'with-player' : 'no-review') + '.png') })
        if (round === 1 && place !== 'Taco Bell') {
          await page.locator('.reviews-places button', { hasText: 'Taco Bell' }).click()
          await page.getByText('Review of Taco Bell').waitFor({ timeout: 10000 })
          await page.locator('.reviews-player iframe').waitFor({ timeout: 5000 })
        }
        await page.getByRole('button', { name: 'Close reviews' }).click()
        await page.waitForTimeout(500)
        if (await page.locator('.reviews-player iframe').count()) problems.push('the player is still loaded after the panel closed')
      }
      await checkPanel(pick, 1)
      console.log('asked YouTube:', JSON.stringify(searches))
      const wantList = ['list ' + KEY + ' ' + LIST + ' first', 'list ' + KEY + ' ' + LIST + ' PAGE2']
      if (JSON.stringify(searches.slice(0, 2)) !== JSON.stringify(wantList)) problems.push('the channel list was not read with the site key, page by page')
      // The other place comes next. The channel list is kept, so it is not read a second time.
      await page.getByRole('button', { name: 'Spin Again' }).click()
      await page.getByText('The wheel picked').waitFor({ timeout: 20000 })
      const second = await page.locator('.pick-name').innerText()
      if (second === pick) problems.push('Spin Again picked the same place')
      await page.waitForTimeout(500)
      await checkPanel(second, 2)
      const lists = searches.filter((line) => line.startsWith('list ') && line.includes(LIST))
      const details = searches.filter((line) => line.startsWith('details ') && !line.includes('WAYNE'))
      if (lists.length !== 2) problems.push('the channel list was read ' + lists.length + ' times in pages, not 2')
      if (details.length !== 1 || details[0] !== 'details ' + KEY + ' TESTvideo02,TESTvideo01') problems.push('the playable check asked: ' + JSON.stringify(details))
      // Opening the page again shows the same places at once, without asking a map server.
      const mapAsks = asked.length
      await page.reload()
      await page.getByRole('button', { name: 'Spin', exact: true }).waitFor({ timeout: 5000 }).catch(() => problems.push('the wheel did not come back after a reload'))
      await page.waitForTimeout(1500)
      if ((await page.locator('.wheel-wrap.is-empty').count()) > 0) problems.push('the wheel is empty after a reload')
      if (asked.length !== mapAsks) problems.push('a map server was asked again on a reload: ' + JSON.stringify(asked.slice(mapAsks)))
      if (searches.filter((line) => line.startsWith('list ') && line.includes(LIST)).length !== 2) problems.push('the channel list was read again on a reload')
      console.log('map servers asked:', JSON.stringify(asked))
      const stored = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('wheel-meal:')))
      console.log('stored:', JSON.stringify(stored))
      if (stored.includes('wheel-meal:reviews:v1')) problems.push('answers from the old search lookup are still stored')
    }
    await ctx.close()
  }
} finally {
  await browser.close()
}
if (problems.length) { console.log('PROBLEMS', problems); process.exit(1) }
console.log('ok')
