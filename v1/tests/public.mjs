// Private loopback fixture only. The test CA lives in this child process, never the OS store.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import fs from 'node:fs'
import tls from 'node:tls'
import https from 'node:https'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'
import WebSocket from 'ws'
import { preflight } from '../scripts/preflight.mjs'
const work = process.env.EDGE_ROOT,
  origin = process.env.VITE_PUBLIC_ORIGIN
const port = Number(process.env.EDGE_PORT)
assert.equal(origin, 'https://game.boom.test:' + port)
const read = (name) => fs.readFileSync(work + '/' + name)
const dir = 'artifacts/public'
fs.mkdirSync(dir, { recursive: true })
const smtpUser = crypto.randomUUID(),
  smtpPass = crypto.randomUUID()
const inbox = new Map()
const mail = tls.createServer({ cert: read('edge.pem'), key: read('edge.key') }, (s) => {
  s.setEncoding('utf8')
  s.on('error', () => {})
  let pending = '',
    recipient = '',
    body = '',
    collecting = false,
    loggedIn = false
  const tell = (line) => s.write(line + '\r\n')
  tell('220 localhost ready')
  s.on('data', (chunk) => {
    pending += chunk
    const lines = pending.split('\r\n')
    pending = lines.pop()
    for (const line of lines) {
      if (collecting) {
        if (line !== '.') {
          body += line + '\r\n'
          continue
        }
        const payload = body.split('\r\n\r\n').slice(1).join('\r\n')
        const text = /Content-Transfer-Encoding: base64/i.test(body)
          ? Buffer.from(payload, 'base64').toString()
          : payload
              .replace(/=\r\n/g, '')
              .replace(/=([A-F0-9]{2})/g, (_, v) => String.fromCharCode(parseInt(v, 16)))
        const code = text.match(/\d{6}/)?.[0]
        if (code && recipient.endsWith('@example.org')) inbox.set(recipient, code)
        collecting = false
        tell('250 accepted')
      } else if (line.startsWith('EHLO')) tell('250-localhost\r\n250 AUTH PLAIN')
      else if (line.startsWith('AUTH PLAIN ')) {
        const parts = Buffer.from(line.slice(11), 'base64').toString().split('\0')
        loggedIn = parts.at(-2) === smtpUser && parts.at(-1) === smtpPass
        tell(loggedIn ? '235 ok' : '535 denied')
      } else if (!loggedIn) tell('530 login required')
      else if (line.startsWith('RCPT TO:')) {
        recipient = line.match(/<([^>]+)>/)?.[1] || ''
        tell('250 ok')
      } else if (line === 'DATA') {
        collecting = true
        tell('354 go ahead')
      } else if (line === 'QUIT') s.end('221 bye\r\n')
      else tell('250 ok')
    }
  })
})
const lookup = (host, opts, cb) => {
  if (host !== 'game.boom.test') return cb(Error('non-test host'))
  if (opts.all) cb(null, [{ address: '127.0.0.1', family: 4 }])
  else cb(null, '127.0.0.1', 4)
}
async function request(path) {
  return await new Promise((resolve, reject) => {
    https
      .get(origin + path, { lookup }, (res) => {
        const chunks = []
        res.on('data', (b) => chunks.push(b))
        res.on('end', () =>
          resolve({
            status: res.statusCode,
            body: Buffer.concat(chunks),
            contentType: res.headers['content-type'],
          }),
        )
      })
      .on('error', reject)
  })
}
let app, edge, browser
const children = []
function launch(file, args, env, cwd) {
  const proc = spawn(file, args, { windowsHide: true, cwd, env: { ...process.env, ...env }, stdio: 'ignore' })
  children.push(proc)
  return proc
}
async function waitFor(fn) {
  for (let i = 0; i < 100; i++) {
    if (await fn()) return
    await delay(100)
  }
  throw Error('fixture did not become ready')
}
const btn = (p, name) => p.getByRole('button', { name, exact: true })
let relays = 0
const sockets = new Set()
async function page(native, room = '') {
  const p = await browser.newPage({
    viewport: native ? { width: 1366, height: 860 } : { width: 390, height: 844 },
    hasTouch: !native,
  })
  p.setDefaultTimeout(9000)
  await p.addInitScript(() => localStorage.setItem('endpoint', 'http://127.0.0.1:1'))
  // Scope TLS trust to Node rather than adding a test certificate to Windows or bypassing browser checks.
  await p.route('**/*', async (r) => {
    const u = new URL(r.request().url())
    if (![origin, 'http://boom.localhost'].includes(u.origin)) return r.abort()
    const resp = await request(u.pathname + u.search)
    await r.fulfill(resp)
  })
  await p.routeWebSocket('**/*', (wire) => {
    const dest = new URL(wire.url())
    assert.ok(dest.origin === origin.replace('https:', 'wss:'))
    const remote = new WebSocket(wire.url(), { lookup, origin: native ? 'http://boom.localhost' : origin })
    sockets.add(remote)
    relays++
    remote.on('message', (data, binary) => wire.send(binary ? data : data.toString()))
    remote.on('error', () => wire.close())
    remote.on('close', () => {
      sockets.delete(remote)
      wire.close()
    })
    wire.onMessage((data) => remote.send(data))
    wire.onClose(() => remote.close())
  })
  await p.goto((native ? 'http://boom.localhost' : origin) + '/' + (room ? '?room=' + room : ''))
  await btn(p, '注册').waitFor()
  await btn(p, '连接与外观').click()
  assert.equal(await p.getByPlaceholder('协议、主机和端口').count(), 0)
  await btn(p, '关闭').click()
  return p
}
async function register(p, i) {
  const email = 'player' + i + '@example.org',
    password = crypto.randomUUID()
  await btn(p, '注册').click()
  if (i === 1) await p.screenshot({ path: dir + '/public-register.png' })
  await p.locator('[name=email]').fill(email)
  await p.locator('[name=password]').fill(password)
  await p.getByPlaceholder('游戏 ID').fill('晴空' + i)
  await btn(p, '发送验证码').click()
  await waitFor(() => inbox.has(email))
  await p.getByText(/秒后重发/).waitFor()
  await p.locator('[name=code]').fill(inbox.get(email))
  inbox.delete(email)
  await btn(p, '注册并进入').click()
  await btn(p, '创建房间').waitFor()
  return { email, password }
}
try {
  mail.listen(0, '127.0.0.1')
  await once(mail, 'listening')
  const conf = fs
    .readFileSync('deploy/Caddyfile', 'utf8')
    .replace('admin off', 'admin off\n  auto_https off')
    .replace('  encode', '  bind 127.0.0.1\n  tls edge.pem edge.key\n  encode')
  fs.writeFileSync(work + '/Caddyfile', conf)
  app = launch(process.execPath, ['apps/server/dist/server.cjs'], {
    REQUIRE_PUBLIC: '1',
    TRUST_PROXY: '1',
    PUBLIC_ORIGIN: origin,
    PORT: String(port + 1),
    HOST: '127.0.0.1',
    WEB_DIR: work + '/web',
    WEBSITE_ICP: '备案展示测试',
    DB_FILE: work + '/store.sqlite',
    SMTP_HOST: 'localhost',
    SMTP_PORT: String(mail.address().port),
    SMTP_FROM: 'game@example.org',
    SMTP_USER_FILE: '',
    SMTP_PASS_FILE: '',
    SMTP_USER: smtpUser,
    SMTP_PASS: smtpPass,
  })
  edge = launch(
    process.env.CADDY_EXE,
    ['run', '--config', 'Caddyfile'],
    {
      GAME_HOST: 'game.boom.test:' + port,
      UPSTREAM: '127.0.0.1:' + (port + 1),
      APPDATA: work,
      LOCALAPPDATA: work,
    },
    work,
  )
  await waitFor(async () => {
    if (edge.exitCode !== null || app.exitCode !== null) throw Error('backend or gateway exited')
    try {
      return (await request('/ready')).status === 200
    } catch {
      return false
    }
  })
  const ready = JSON.parse((await request('/ready')).body)
  assert.deepEqual(ready, { game: 'boom-v1', version: 3, origin, verification: true, mailConfigured: true })
  console.log('PASS Caddy HTTPS, trusted test certificate, readiness and origin')
  await preflight(origin, lookup)
  browser = await chromium.launch({ channel: 'chrome' })
  const a = await page(true)
  const account = await register(a, 1)
  await btn(a, '退出登录').click()
  await btn(a, '进入大厅').waitFor()
  await a.locator('[name=email]').fill(account.email)
  await a.locator('[name=password]').fill(account.password)
  await btn(a, '进入大厅').click()
  await btn(a, '创建房间').click()
  await btn(a, '确认创建').click()
  const code = await a.locator('.code').innerText()
  await a.getByText(origin + '/?room=' + code, { exact: true }).waitFor()
  await a.screenshot({ path: dir + '/public-invite.png' })
  const b = await page(false, code)
  const icp = b.getByRole('link', { name: '备案展示测试' })
  assert.equal(await icp.getAttribute('href'), 'https://beian.miit.gov.cn/')
  console.log('PASS optional website filing footer and MIIT link')
  await register(b, 2)
  assert.ok((await b.getByPlaceholder('输入房间码').inputValue()) === code)
  await btn(b, '加入').click()
  for (const p of [a, b]) await btn(p, '准备').click()
  await btn(a, '开始对局').click()
  for (const p of [a, b]) await p.locator('.board').waitFor()
  await delay(3500)
  const actor = (await a.getByText('轮到你了', { exact: true }).count()) ? a : b
  await actor.locator('[data-i="49"]').click()
  await waitFor(
    async () => (await a.getByText(/安全开格/).count()) > 0 && (await b.getByText(/安全开格/).count()) > 0,
  )
  console.log(
    'PASS native-origin and mobile web via TLS relay, SMTP AUTH and OTP registration, logout/login, HTTPS invite, both players see first open',
  )
  for (const p of [a, b]) {
    if (p === a) {
      await btn(p, '离开').click()
      await btn(p, '确认退出').click()
    } else await btn(p, '返回大厅').click()
    await btn(p, '随机匹配').waitFor()
  }
  for (const p of [a, b]) {
    await btn(p, '随机匹配').click()
    await p.getByLabel('匹配总人数').selectOption('2')
    await btn(p, '开始匹配').click()
  }
  for (const p of [a, b]) await p.locator('.board').waitFor()
  console.log('PASS two-player matchmaking, WSS connections', relays)
} finally {
  for (const s of sockets) s.terminate()
  await browser?.close()
  for (const proc of children) if (proc.exitCode === null) proc.kill()
  mail.close()
}
