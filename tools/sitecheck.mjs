#!/usr/bin/env node
// Checks two things over http that the file walkthrough cannot: the screen shown when every map
// server fails, and a built-in key read from config.json. All outside answers are stand-ins.
// usage: node sitecheck.mjs <base url of a server for dist/> <out-dir>
import chromium from '@sparticuz/chromium'
import { chromium as pw } from 'playwright-core'
import path from 'node:path'

const [base, outDir] = process.argv.slice(2)
const browser = await pw.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true })
const problems = []
try {
  for (const mode of ['failure', 'sitekey']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
    const searches = []
    const asked = []
    await ctx.route(/^https?:\/\//, (route) => {
      const url = route.request().url()
      const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })
      if (url.startsWith(base)) {
        if (url.endsWith('/config.json') && mode === 'sitekey') return json({ youtubeKey: 'STANDIN_KEY_for_this_test_0001' })
        return route.continue()
      }
      if (url.includes('zippopotam')) return json({ places: [{ 'place name': 'Litchfield', 'state abbreviation': 'IL', latitude: '39.1638', longitude: '-89.7674' }] })
      if (url.includes('/interpreter')) {
        const host = new URL(url).host
        asked.push(host + ' ' + route.request().method())
        if (mode === 'sitekey') return json({ elements: [{ type: 'node', id: 1, lat: 39.17, lon: -89.767, tags: { amenity: 'fast_food', name: 'Taco Bell', brand: 'Taco Bell', cuisine: 'mexican' } }, { type: 'node', id: 2, lat: 39.171, lon: -89.767, tags: { amenity: 'fast_food', name: 'Subway', brand: 'Subway', cuisine: 'sandwich' } }] })
        if (host.includes('private.coffee')) return json({}, 504)
        if (host.includes('dresel')) return route.abort('failed')
        return json({ elements: [], remark: 'runtime error: Query timed out in "query" at line 3 after 21 seconds.' })
      }
      if (url.startsWith('https://www.googleapis.com/youtube/v3/search')) {
        const q = new URL(url)
        searches.push(q.searchParams.get('key') + ' ' + q.searchParams.get('q'))
        return json({ items: [{ id: { videoId: 'TESTvideo01' }, snippet: { title: 'Sample review' } }] })
      }
      if (url.includes('youtube-nocookie.com/embed/')) return route.fulfill({ status: 200, contentType: 'text/html', body: '<body>player stand-in</body>' })
      problems.push('unexpected request: ' + url)
      return route.abort()
    })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => problems.push('pageerror: ' + e.message))
    await page.goto(base)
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
    } else {
      await page.getByRole('button', { name: 'Spin', exact: true }).click()
      await page.getByText('The wheel picked').waitFor({ timeout: 20000 })
      const pick = await page.locator('.pick-name').innerText()
      await page.waitForTimeout(500)
      // A spin alone asks YouTube nothing: the search waits until the reviews panel is opened.
      if (searches.length) problems.push('a search ran while the reviews panel was closed')
      await page.getByRole('button', { name: "Reviewbrah's Review", exact: true }).click()
      await page.getByText('Review of ' + pick).waitFor({ timeout: 10000 })
      await page.locator('.reviews-player iframe').waitFor({ timeout: 5000 })
      console.log('searches:', JSON.stringify(searches))
      if (searches[0] !== 'STANDIN_KEY_for_this_test_0001 ' + pick) problems.push('search did not use the site key')
      await page.waitForTimeout(500)
      await page.screenshot({ path: path.join(outDir, 'review-panel-with-player.png') })
      await page.getByRole('button', { name: 'Close reviews' }).click()
      await page.waitForTimeout(500)
      if (await page.locator('.reviews-player iframe').count()) problems.push('the player is still loaded after the panel closed')
    }
    await ctx.close()
  }
} finally {
  await browser.close()
}
if (problems.length) { console.log('PROBLEMS', problems); process.exit(1) }
console.log('ok')
