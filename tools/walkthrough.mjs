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

const browser = await pw.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true })
const errors = []
const playerUrls = new Set()
const searches = []
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  await ctx.route(/^https?:\/\//, (route) => {
    const url = route.request().url()
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })
    if (url.includes('zippopotam')) return json({ places: [{ 'place name': 'Litchfield', 'state abbreviation': 'IL', latitude: '39.1638', longitude: '-89.7674' }] })
    if (url.includes('/api/interpreter')) return json({ elements })
    // YouTube's search, answered with one made-up video per place so the key path can be walked.
    if (url.startsWith('https://www.googleapis.com/youtube/v3/search')) {
      const q = new URL(url)
      searches.push(q.searchParams.get('channelId') + ' ' + q.searchParams.get('q'))
      return json({ items: [{ id: { videoId: 'TESTvideo01' }, snippet: { title: 'Sample review of ' + q.searchParams.get('q') } }] })
    }
    // The video player cannot load here, so a plain stand-in fills its frame.
    if (url.includes('youtube-nocookie.com/embed/')) {
      playerUrls.add(url)
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<body style="margin:0;display:grid;place-items:center;height:100vh;background:#17131f;color:#fff;font:14px sans-serif">Video player (stand-in for this test)</body>' })
    }
    errors.push('unexpected request: ' + url)
    return route.abort()
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()))
  const shot = (name) => page.screenshot({ path: path.join(outDir, name + '.png') })

  await page.goto(pathToFileURL(path.resolve(src)).href)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  await shot('01-anime-location')
  await page.getByLabel('Zip code').fill('62056')
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('button', { name: 'Spin', exact: true }).waitFor()
  await page.waitForTimeout(600)
  await shot('02-anime-wheel')
  await page.getByLabel('Filter in plain words').fill('chicken or tacos, no taco bell, within 2 miles')
  await page.waitForTimeout(900)
  await shot('03-anime-filter')
  await page.getByLabel('Clear filter').click()
  await page.waitForTimeout(700)
  await page.getByRole('button', { name: 'Spin', exact: true }).click()
  await page.waitForTimeout(1500)
  await shot('04-anime-spinning')
  await page.getByText('The wheel picked').waitFor({ timeout: 15000 })
  await page.waitForTimeout(700)
  await shot('05-anime-result')
  const picked = await page.locator('.result-name').innerText()
  const pointerIndex = await page.evaluate(() => document.querySelector('.wheel g')?.getAttribute('transform'))
  console.log('picked:', picked, '| wheel transform:', pointerIndex)
  console.log('doordash link:', await page.getByRole('link', { name: 'Open in DoorDash' }).getAttribute('href'))
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.waitForTimeout(500)
  await shot('06-anime-settings')
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('radio', { name: 'Zen' }).click()
  await page.waitForTimeout(900)
  await shot('07-zen-wheel')
  await page.getByRole('button', { name: 'Let Go' }).click()
  await page.getByText('The wheel settled on').waitFor({ timeout: 20000 })
  await page.waitForTimeout(1200)
  await shot('08-zen-result')
  // Reviews section at the bottom, in both modes and with Wayne mode on.
  await page.getByRole('button', { name: 'Done' }).click()
  const reviews = page.locator('.reviews')
  await reviews.scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForTimeout(300)
  await shot('09-zen-reviews')
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.getByRole('radio', { name: 'Anime' }).click()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForTimeout(300)
  await shot('10-anime-reviews')
  await page.getByRole('switch', { name: 'Wayne mode' }).click()
  await page.waitForTimeout(300)
  await shot('11-anime-wayne-mode')
  console.log('review link:', await page.locator('.reviews-pick').getAttribute('href'))
  // No key yet: the section offers the links and the key button.
  await shot('12-anime-reviews-no-key')
  await page.getByRole('button', { name: 'Add YouTube Key' }).click()
  await page.getByLabel('YouTube key').fill('TEST-KEY')
  await page.getByRole('button', { name: 'Close' }).click()
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.getByRole('button', { name: 'Spin', exact: true }).click()
  await page.getByText('The wheel picked').waitFor({ timeout: 20000 })
  await page.getByRole('button', { name: 'Done' }).click()
  await page.locator('.reviews-player iframe').waitFor({ timeout: 5000 })
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForTimeout(500)
  await shot('13-anime-review-player')
  await page.locator('.reviews-places button').first().click()
  await page.waitForTimeout(400)
  console.log('searches:', searches.join(' | '))
  console.log('player src:', await page.locator('.reviews-player iframe').getAttribute('src'))
  console.log('players:', [...playerUrls].join(' | '))
  console.log('newest link:', await page.locator('.reviews-newest').getAttribute('href'))
  console.log('saved settings:', await page.evaluate(() => localStorage.getItem('wheel-meal:settings:v1')))
} finally {
  await browser.close()
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
console.log('ok')
