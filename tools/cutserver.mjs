// Serves the built page. mode=full | cut-once | cut-always : cut sends only the first part, then closes.
import http from 'node:http'
import fs from 'node:fs'
const [file, port, mode, cutAt] = process.argv.slice(2)
const body = fs.readFileSync(file)
let served = 0
http.createServer((req, res) => {
  if (!req.url.startsWith('/wheel-meal/')) { res.writeHead(404); return res.end() }
  served++
  const cut = mode === 'cut-always' || (mode === 'cut-once' && served === 1)
  if (!cut) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': body.length }); return res.end(body) }
  // Like an interrupted or broken copy: part of the file, then the end of the response.
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  res.end(body.subarray(0, Number(cutAt)))
}).listen(Number(port), '127.0.0.1')
