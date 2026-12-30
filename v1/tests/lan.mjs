import { chromium } from 'playwright'
import { networkInterfaces } from 'node:os'
import { join, resolve } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, existsSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import lan from '../scripts/lan.cjs'
const root = resolve(process.argv[2], 'server')
assert(!existsSync(join(root, 'data')), 'Tests require a freshly extracted copy without player data')
const solo = process.argv.includes('--solo')
const dir = process.env.LAN_REPORT || 'artifacts/reports/lan'
mkdirSync(dir, { recursive: true })
const choices = lan.candidates(networkInterfaces())
assert.deepEqual(
  lan
    .candidates({
      WiFi: [
        { address: '203.0.113.1' },
        { address: '10.0.0.7' },
        { address: '172.32.1.2' },
        { address: '172.31.1.1' },
        { address: '::1' },
        { address: '10.0.0.7' },
      ],
    })
    .map((x) => x.address),
  ['10.0.0.7', '172.31.1.1'],
)
if (!solo) assert(choices.length, 'No LAN IP detected')
const host = solo ? '127.0.0.1' : choices[0].address
const port = solo ? '39774' : '39775'
const url = 'http://' + host + ':' + port
const flags = solo ? ['--solo'] : []
const service = () =>
  spawn(join(root, 'node.exe'), ['lan.cjs', '--no-open', ...flags], {
    cwd: root,
    windowsHide: true,
    env: { ...process.env, BOOM_LAN_PORT: port },
  })
const proc = service()
if (!solo && choices.length > 1) proc.stdin.write('1\n')
const btn = (p, name) => p.getByRole('button', { name, exact: true })
const code = (p) => p.getByPlaceholder('输入房间码')
const ctxErrors = []
let browser
const mode = solo ? 'solo' : 'lan'
async function qr(el, value, name) {
  const data = await el.screenshot()
  if (process.env.QR_READER) {
    const parsed = spawnSync('python', [process.env.QR_READER], { input: data })
    assert.equal(parsed.status, 0, 'QR decoding failed')
    assert.ok(parsed.stdout.toString().trim() === value, 'QR target mismatch')
    console.log('PASS decoded ' + name)
  }
}
async function register(p, name) {
  await btn(p, '注册').click()
  assert.equal(await p.locator('[name=code]').count(), 0)
  await p.locator('[name=email]').fill(crypto.randomUUID() + '@example.org')
  await p.locator('[name=password]').fill(crypto.randomUUID())
  await p.getByPlaceholder('游戏 ID').fill(name)
  await btn(p, '注册并进入').click()
  await btn(p, '创建房间').waitFor()
}
try {
  let up = false
  for (let i = 0; i < 40 && !up; i++) {
    await delay(150)
    const status = await fetch(url + '/ready')
      .then((r) => r.json())
      .catch(() => null)
    up = status?.game === 'boom-v1' && status.verification === false
  }
  assert(proc.exitCode === null && up, 'Local host failed')
  const conflict = service()
  if (!solo && choices.length > 1) conflict.stdin.write('1\n')
  let message = ''
  conflict.stderr.on('data', (b) => (message += String(b)))
  assert.equal((await once(conflict, 'exit'))[0], 1)
  assert.match(message, /端口已被占用/)
  browser = await chromium.launch({ channel: 'chrome', args: ['--no-proxy-server'] })
  const context = await browser.newContext({ viewport: { width: 1366, height: 840 } })
  context.setDefaultTimeout(9000)
  context.on('page', (p) => p.on('pageerror', (e) => ctxErrors.push(e.name)))
  const h = await context.newPage()
  await h.goto(url + '/?lan=1')
  await h.getByText(/服务已就绪/).waitFor()
  if (!solo) await qr(h.locator('.lan-qr svg'), url + '/', 'lobby QR')
  for (const width of [360, 390, 768, 1366]) {
    await h.setViewportSize({ width, height: 840 })
    assert.equal(await h.evaluate(() => document.documentElement.scrollWidth), width)
    if (width === 360 || width === 1366)
      await h.screenshot({
        path: join(dir, mode + '-' + width + '.png'),
        fullPage: true,
        mask: solo ? [] : [h.locator('.lan-qr svg'), h.locator('.lan-url span')],
        maskColor: '#E6D6B3',
      })
  }
  const open = async (i) => {
    const event = context.waitForEvent('page')
    await h.locator('.lan-card a').nth(i).click()
    return event
  }
  const a = await open(0)
  const b = await open(1)
  await register(a, '泡芙队长')
  await register(b, '小熊汽水')
  await Promise.all([a.reload(), b.reload(), h.reload()])
  await a
    .locator('.profile')
    .getByText('泡芙队长')
    .or(a.locator('.profile').filter({ hasText: '泡芙队长' }))
    .first()
    .waitFor()
  await b.locator('.profile').filter({ hasText: '小熊汽水' }).waitFor()
  await btn(a, '困难').click()
  await btn(a, '创建房间').click()
  await btn(a, '确认创建').click()
  const room = await a.locator('.code').textContent()
  const link = url + '/?room=' + room
  if (solo) assert.equal(await a.locator('.invite svg[viewBox]:not(.lucide)').count(), 0)
  else await qr(a.locator('.invite svg:not(.lucide)'), link, 'room QR')
  await code(b).fill(link)
  assert.equal(await code(b).inputValue(), room)
  await btn(b, '加入').click()
  const c = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  c.setDefaultTimeout(9000)
  // Model the user's local network permission for the isolated WebView-origin test only.
  await c.context().grantPermissions(['local-network-access'], { origin: 'http://boom.localhost' })
  await c.route('http://boom.localhost/**', async (r) => {
    const u = new URL(r.request().url())
    // Native shells read packaged assets locally without the HTTP site's response headers.
    if (!/^\/(index\.html|assets\/[\w.-]+)$/.test(u.pathname)) return r.abort()
    await r.fulfill({ path: join(root, 'web', u.pathname) })
  })
  await c.goto('http://boom.localhost/index.html')
  await btn(c, '先设置联机服务').click()
  const field = c.getByPlaceholder('协议、主机和端口')
  await field.fill(host + ':' + port)
  await btn(c, '检测连接').click()
  await c.getByText('联机服务正常，可以连接').waitFor()
  await field.fill(link)
  await btn(c, '连接').click()
  await c.getByText('好友邀请 · 房间 ' + room).waitFor()
  await register(c, '青柠')
  assert.equal(await code(c).inputValue(), room)
  await btn(c, '加入').click()
  const ps = [a, b, c]
  await Promise.all(ps.map((p) => btn(p, '准备').click()))
  await btn(a, '开始对局').click()
  await Promise.all(ps.map((p) => p.locator('.board').waitFor()))
  await delay(3300)
  console.log(
    'PASS host launch, port collision, mobile layout, independent seats, reload, native-origin invitation, 3 ready',
  )
  let count = 0,
    vision = false
  while (!(await a.locator('.results').count())) {
    if (++count > 220) throw Error('no finish')
    const idx = (await Promise.all(ps.map((p) => p.locator('.turn.my').count()))).indexOf(1)
    assert(idx >= 0, 'missing turn')
    const actor = ps[idx]
    const tiles = actor.locator('[data-i][data-n="-1"]')
    const n = await tiles.count()
    if (!n) {
      await Promise.all(ps.map((p) => btn(p, '向右').click()))
      await delay(400)
      continue
    }
    await tiles.nth(count === 1 ? Math.floor(n / 2) : Math.floor(Math.random() * n)).click()
    await delay(350)
    if (count === 1) {
      for (const p of ps) assert((await p.locator('.recent').count()) >= 4)
      await a.screenshot({ path: join(dir, mode + '-board.png') })
    }
    if (!vision)
      for (const p of ps)
        if (await btn(p, '透视').count()) {
          await btn(p, '透视').click()
          await btn(p, '普通观战').click()
          vision = true
          break
        }
  }
  const end = await Promise.all(ps.map((p) => p.locator('.results').innerText()))
  assert.equal(new Set(end).size, 1)
  assert(vision)
  await a.screenshot({ path: join(dir, mode + '-result.png') })
  await btn(a, '再来一局').click()
  await b.locator('.code').waitFor()
  assert.deepEqual(ctxErrors, [])
  proc.kill()
  await h.getByText(/连接中断/).waitFor()
  console.log(
    'PASS ' +
      mode +
      ' game moves ' +
      count +
      ', last open, spectate, all results equal, rematch, service down indication',
  )
} finally {
  if (proc.exitCode === null) proc.kill()
  await browser?.close()
}
