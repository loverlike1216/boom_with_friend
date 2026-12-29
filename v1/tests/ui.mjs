import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const base = process.env.URL || 'http://127.0.0.1:3210'
const browser = await chromium.launch({ channel: 'chrome' })
const folder = 'artifacts/reports/'
const pages = [],
  frames = [],
  problems = []
const id = Date.now().toString(36)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function shot(p, name) {
  await p.screenshot({ path: folder + name + '.png' })
  const size = await p.evaluate(() => [
    innerWidth,
    innerHeight,
    document.documentElement.scrollWidth,
    document.documentElement.scrollHeight,
  ])
  console.log(name, size.join(' '))
  assert.ok(size[2] <= size[0] + 1)
}
const button = (p, name) => p.getByRole('button', { name, exact: true })
async function create(n, room = '') {
  const mobile = n !== 0
  const p = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 900 },
    hasTouch: mobile,
    isMobile: mobile,
  })
  p.setDefaultTimeout(6000)
  pages.push(p)
  p.on('pageerror', (e) => problems.push(e.name))
  p.on('websocket', (w) => {
    w.on('framesent', ({ payload }) => {
      if (typeof payload === 'string' && payload.includes('["command",')) {
        const data = JSON.parse(payload.slice(payload.indexOf('[')))[1]
        frames.push(data.type)
        assert.ok(!/flag|note/i.test(payload))
      }
    })
    w.on('framereceived', ({ payload }) => {
      if (typeof payload === 'string' && payload.includes('["state",'))
        assert.doesNotMatch(payload, /"(seed|mines|token|email|hash|password|flags)"/)
    })
  })
  await p.goto(base + '/?room=' + room)
  if (!n) await shot(p, 'login')
  await button(p, '注册').click()
  await p.locator('[name=email]').fill('t' + id + n + '@example.org')
  await p.locator('[name=password]').fill(crypto.randomUUID())
  await p.getByPlaceholder('游戏 ID').fill(['星', '桃', '松'][n] + id)
  await p.locator('.avatars button').nth(n).click()
  await button(p, '注册并进入').click()
  await button(p, '创建房间').waitFor()
  if (room) {
    assert.equal(await p.getByPlaceholder('输入房间码').inputValue(), room)
    await button(p, '加入').click()
  }
  return p
}
async function theme(p, i) {
  await button(p, '连接与外观').click()
  await button(p, ['奶油岛', '星夜航线', '经典工坊'][i]).click()
  await button(p, '关闭').click()
}
async function long(p, c) {
  const { x, y, width, height } = await c.boundingBox(),
    cdp = await p.context().newCDPSession(p)
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
  })
  await wait(600)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
}
try {
  const a = await create(0)
  await shot(a, 'lobby')
  await button(a, '创建房间').click()
  await button(a, '8').click()
  await button(a, '确认创建').click()
  const room = await a.locator('.code').textContent()
  const b = await create(1, room),
    c = await create(2, room)
  await shot(a, 'room')
  await Promise.all(pages.map((p) => button(p, '准备').click()))
  await button(a, '开始对局').click()
  await a.locator('.board').waitFor()
  await wait(3300)
  const cell = (p, i) => p.locator('[data-i="' + i + '"]')
  const first = await Promise.all(pages.map((p) => p.locator('.turn.my').count()))
  const turn = pages[first.indexOf(1)]
  assert.ok(turn)
  const before = frames.length
  await long(b, cell(b, 0))
  await cell(b, 0).locator('.mark').waitFor()
  await cell(a, 1).click({ button: 'right' })
  await cell(a, 1).locator('.mark').waitFor()
  assert.equal(await c.locator('.cell .mark').count(), 0)
  assert.equal(await cell(b, 1).locator('.mark').count(), 0)
  await theme(b, 1)
  assert.equal(await cell(b, 0).locator('.mark').count(), 1)
  assert.ok(frames.slice(before).every((t) => t === 'sync'))
  await b.reload()
  await cell(b, 0).locator('.mark').waitFor()
  await cell(turn, 10).click()
  await Promise.all(pages.map((p) => p.locator('[data-i="10"][data-n="0"]').waitFor()))
  await wait(400)
  const count = () => frames.filter((t) => t === 'open').length
  const openCount = count()
  assert.ok((await a.locator('.recent').count()) >= 4)
  assert.equal(await a.locator('.origin').count(), 1)
  const board = a.locator('.world'),
    bb = await board.boundingBox()
  await a.mouse.move(bb.x + bb.width * 0.4, bb.y + bb.height * 0.4)
  await a.mouse.down()
  await a.mouse.move(bb.x + bb.width * 0.98, bb.y + bb.height * 0.45, { steps: 16 })
  await a.mouse.up()
  await wait(250)
  assert.match(await a.locator('.pan').textContent(), /-1/)
  await a.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2)
  await a.mouse.wheel(0, -250)
  await wait(200)
  assert.ok(Number(await board.getAttribute('data-zoom')) > 1)
  await button(a, '复位').click()
  const ses = await b.context().newCDPSession(b)
  const touch = (type, touchPoints) => ses.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', [
    { x: 130, y: 350, id: 1 },
    { x: 230, y: 350, id: 2 },
  ])
  await touch('touchMove', [
    { x: 75, y: 350, id: 1 },
    { x: 285, y: 350, id: 2 },
  ])
  await touch('touchEnd', [])
  await wait(300)
  assert.ok(Number(await b.locator('.world').getAttribute('data-zoom')) > 1.2)
  await button(b, '复位').tap()
  await touch('touchStart', [{ x: 50, y: 450, id: 1 }])
  await touch('touchMove', [{ x: 330, y: 440, id: 1 }])
  await touch('touchEnd', [])
  await wait(250)
  assert.match(await b.locator('.pan').textContent(), /-1/)
  await touch('touchStart', [{ x: 150, y: 440, id: 1 }])
  await touch('touchCancel', [])
  await ses.detach()
  assert.equal(count(), openCount)
  await button(b, '复位').tap()
  console.log('PASS mouse drag, wheel, pinch, touch drag, cancel, last area, no accidental open')
  for (const p of pages) assert.equal(await p.locator('.cell .mark').count(), 0)
  console.log('PASS invitation, private flags, long press, reload, theme, zero expansion')
  for (let i = 0; i < 3; i++) {
    await theme(a, i)
    await theme(b, i)
    await shot(a, 'desktop-' + i)
    await shot(b, 'phone-' + i)
  }
  for (const [width, height] of [
    [360, 800],
    [768, 1024],
    [844, 390],
    [1920, 1080],
    [1366, 768],
  ]) {
    await a.setViewportSize({ width, height })
    await wait(180)
    await shot(a, 'view-' + width)
  }
  await button(b, '放大拖动').tap()
  await button(b, '复位').tap()
  await button(b, '向左').tap()
  await b.locator('.pan').getByText(/-1/).waitFor()
  await button(b, '定位最近落点').tap()
  await cell(a, 0).focus()
  await a.keyboard.press('ArrowRight')
  assert.equal(await a.evaluate(() => document.activeElement.dataset.i), '1')
  for (const p of [c, b]) {
    await button(p, '离开').click()
    await button(p, '确认退出').click()
  }
  await button(a, '再来一局').waitFor()
  await shot(a, 'results')
  await button(a, '再来一局').click()
  await button(a, '准备').waitFor()
  assert.deepEqual(problems, [])
  console.log('PASS avatars, resize, keyboard, zoom, map pages, results, rematch')
} finally {
  await browser.close()
}
