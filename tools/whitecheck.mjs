// Opens the page from a local server that hands out a cut-off copy, and records what the visitor ends up with.
import chromium from '@sparticuz/chromium'
import { chromium as pw } from 'playwright-core'
import { spawn } from 'node:child_process'
const [file, server] = process.argv.slice(2)
const size = (await import('node:fs')).statSync(file).size
const cases = [
  ['whole copy', 'full', 0, 'draws'],
  ['cut in the script, once', 'cut-once', 120000, 'draws'],
  ['cut in the styles, once', 'cut-once', 700000, 'draws'],
  ['cut just before the root, once', 'cut-once', size - 300, 'draws'],
  ['cut in the script, every time', 'cut-always', 120000, 'stuck'],
]
const browser = await pw.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true })
let port = 8790, bad = 0
for (const [name, mode, cut, want] of cases) {
  port++
  const srv = spawn('node', [server, file, String(port), mode, String(cut)], { stdio: 'ignore' })
  await new Promise((r) => setTimeout(r, 400))
  const ctx = await browser.newContext({ viewport: { width: 430, height: 900 } })
  const pg = await ctx.newPage()
  const errs = []
  pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 60)))
  const t0 = Date.now()
  await pg.goto(`http://127.0.0.1:${port}/wheel-meal/`, { waitUntil: 'load' }).catch(() => {})
  let got = 'blank'
  while (Date.now() - t0 < 16000) {
    got = await pg.evaluate(() => document.getElementById('wheel-meal-stuck') ? 'stuck'
      : document.querySelector('#root > .app, #root > *:not(.start-broken)') ? 'draws' : 'blank').catch(() => 'blank')
    if (got === want) break
    await pg.waitForTimeout(250)
  }
  const url = pg.url().replace(`http://127.0.0.1:${port}`, '')
  const ok = got === want && (want !== 'draws' || url === '/wheel-meal/')
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${got} after ${((Date.now() - t0) / 1000).toFixed(1)} s, address ${url}${errs.length ? ', errors: ' + errs.join(' | ') : ''}`)
  if (want === 'stuck' && got === 'stuck') await pg.screenshot({ path: '/tmp/wm-white-stuck.png' })
  await ctx.close()
  srv.kill()
}
await browser.close()
console.log(bad ? `${bad} failed` : 'ok')
