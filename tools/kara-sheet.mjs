#!/usr/bin/env node
// Draws every outfit side by side, one row per pose, into one SVG file.
// usage: npx esbuild src/kara/kara.ts --bundle --format=esm --outfile=/tmp/kara.mjs
//        node tools/kara-sheet.mjs /tmp/kara.mjs out.svg [pose ...]
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'

const [, , modulePath, outPath, ...only] = process.argv
const { karaSvg, OUTFITS } = await import(pathToFileURL(modulePath).href)
const poses = only.length ? only : ['idle', 'cheer', 'spin', 'pout', 'sleepy']
const outfits = Object.keys(OUTFITS)
const W = 600, H = 680, PAD = 40, LABEL = 70
let body = ''
poses.forEach((pose, r) => {
  outfits.forEach((id, c) => {
    const inner = karaSvg(pose, id).replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>.*?<\/title>/, '')
      .replace(/id="c(\d+)"/g, `id="${id}${pose}c$1"`).replace(/url\(#c(\d+)\)/g, `url(#${id}${pose}c$1)`)
      .replace(/id="(sticker|kara)"/g, '')
    body += `<g transform="translate(${PAD + c * (W + PAD)},${PAD + r * (H + PAD)})">${inner}</g>`
  })
})
outfits.forEach((id, c) => {
  body += `<text x="${PAD + c * (W + PAD) + W / 2}" y="${PAD + poses.length * (H + PAD) + 34}" font-family="sans-serif" font-size="40" font-weight="700" fill="#1B1740" text-anchor="middle">${OUTFITS[id].name}</text>`
})
const w = PAD + outfits.length * (W + PAD), h = PAD + poses.length * (H + PAD) + LABEL
fs.writeFileSync(outPath, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#C9C4E8"/>${body}</svg>`)
console.log('wrote', outPath, w, h)
