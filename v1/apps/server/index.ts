import { createServer } from 'node:http'
import { readFile } from 'node:fs'
import { join, extname } from 'node:path'
import { Server } from 'socket.io'
import { lobby } from './lobby.ts'
import { origin as official, publicMode, mailConfigured } from './public.ts'
import { version } from '../../packages/protocol/index.ts'
const websiteIcp = publicMode ? process.env.WEBSITE_ICP?.trim() : ''
if (websiteIcp && !/^[\p{Script=Han}a-zA-Z0-9 -]{5,48}$/u.test(websiteIcp))
  throw Error('WEBSITE_ICP 仅填写实际网站备案编号，不含 HTML')
const dir = process.env.WEB_DIR || 'apps/client/dist'
const mime: Record<string, string> = {
  '.txt': 'text/plain; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}
export const http = createServer((req, res) => {
  const path = req.url?.split('?')[0] || '/'
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
  )
  if (path === '/ready') {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json')
    if (publicMode && !mailConfigured) res.statusCode = 503
    res.end(
      JSON.stringify({
        game: 'boom-v1',
        version,
        origin: official,
        verification: publicMode,
        mailConfigured: publicMode && mailConfigured,
      }),
    )
    return
  }
  if (path === '/health') {
    res.setHeader('Access-Control-Allow-Origin', 'http://boom.localhost')
    res.setHeader('Cache-Control', 'no-store')
    res.end('boom-v1')
    return
  }
  const file = path === '/' ? '/index.html' : path
  if (!/^\/(?:index\.html|assets\/[\w.-]+|licenses\.txt|icon\.svg)$/.test(file)) {
    res.writeHead(404).end()
    return
  }
  readFile(join(dir, file), (err, buf) => {
    if (err) {
      res.writeHead(404).end()
      return
    }
    res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream')
    if (websiteIcp && file === '/index.html') {
      res.setHeader('Cache-Control', 'no-store')
      res.end(buf.toString().replace('</head>', `<meta name="website-icp" content="${websiteIcp}"></head>`))
      return
    }
    res.end(buf)
  })
})
const io = new Server(http, {
  serveClient: false,
  transports: ['websocket'],
  maxHttpBufferSize: 4096,
  pingInterval: 7000,
  pingTimeout: 6000,
  allowRequest(req, cb) {
    const origin = req.headers.origin
    cb(
      null,
      !origin ||
        origin === 'http://boom.localhost' ||
        (publicMode ? origin === official : origin === 'http://' + req.headers.host),
    )
  },
})
const stop = lobby(io)
process.once('SIGTERM', () => {
  stop()
  io.close()
})
http.listen(Number(process.env.PORT || 3210), process.env.HOST || '127.0.0.1', () =>
  console.log('Boom v1 ready', http.address()),
)
