import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import fs from 'node:fs'
const browser = await chromium.launch({ channel: 'chrome' })
const filming = process.env.TRAILER === '1'
const movie = filming ? await import('./trailer.mjs') : undefined
const mixed = process.env.MIXED === '1'
const folder = filming
  ? 'artifacts/public/footage/'
  : mixed
    ? 'artifacts/reports/six/'
    : 'artifacts/steam/screens/'
fs.mkdirSync(folder, { recursive: true })
const pages = [],
  states = []
const btn = (p, t) => p.getByRole('button', { name: t, exact: true })
const names = ['晴天团子', '橘子糖', '小熊汽水', '青柠', '星野', '海盐饼干']
const suffix = filming ? '' : String(Date.now()).slice(-2)
async function shot(p, name) {
  await delay(460)
  await p.screenshot({ path: folder + name + '.png' })
}
try {
  let room = ''
  for (const [i, name] of names.entries()) {
    const phone = mixed && i % 2 === 1
    const p = await browser.newPage(
      phone
        ? { isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } }
        : { viewport: { width: 1920, height: 1080 } },
    )
    p.setDefaultTimeout(6500)
    pages.push(p)
    p.on('websocket', (w) =>
      w.on('framereceived', ({ payload }) => {
        if (typeof payload === 'string' && payload.includes('["state",'))
          states[i] = JSON.parse(payload.slice(payload.indexOf('[')))[1]
      }),
    )
    await p.goto(process.env.URL + '/?room=' + room)
    await btn(p, '注册').click()
    await p.locator('[name=email]').fill(crypto.randomUUID() + '@example.org')
    await p.locator('[name=password]').fill(crypto.randomUUID())
    await p.getByPlaceholder('游戏 ID').fill(name + suffix)
    await p.locator('.avatars button').nth(i).click()
    await btn(p, '注册并进入').click()
    await btn(p, '创建房间').waitFor()
    if (i % 3) {
      await btn(p, '连接与外观').click()
      await btn(p, i % 3 === 1 ? '星夜航线' : '经典工坊').click()
      await btn(p, '关闭').click()
    }
    if (i === 0) {
      await btn(p, '入门').click()
      await btn(p, '创建房间').click()
      await btn(p, '6').click()
      await btn(p, '确认创建').click()
      room = await p.locator('.code').textContent()
    } else await btn(p, '加入').click()
    await btn(p, '准备').click()
  }
  await btn(pages[0], '开始对局').click()
  await delay(3450)
  if (movie) await movie.start(pages[0])
  let vision = false,
    screens = 0
  for (let j = 0; j < 150; j++) {
    const r = states[0].room,
      g = r.game
    if (g.phase === 'end') {
      if (movie) {
        await movie.switchView(pages[0])
        await delay(2800)
        await movie.finish()
      }
      await shot(pages[0], '06-results')
      for (const state of states) assert.deepEqual(state.room.players, r.players)
      assert.deepEqual(r.players.map((x) => x.rank).sort(), [1, 2, 3, 4, 5, 6])
      if (mixed) await shot(pages[1], '08-mobile')
      console.log(
        'PASS 6 independent browser accounts to end',
        g.turnId,
        r.players.map((p) => p.rank),
      )
      break
    }
    if (movie && [8, 16, 24].includes(g.turnId))
      await movie.switchView(pages[g.turnId === 8 ? 1 : g.turnId === 16 ? 2 : 0])
    const k = states.findIndex((s) => s.id === r.players[g.current].id)
    const p = pages[k]
    const options = g.cells.flatMap((n, i) => (n === -1 ? [i] : []))
    if (!options.length) {
      await Promise.all(pages.map((x) => btn(x, '向右').click()))
      await delay(450)
      continue
    }
    if ([4, 9, 14, 18, 21].includes(g.turnId)) {
      const page = pages[screens % 3]
      const cell = page.locator('[data-i="' + options.at(-1) + '"]')
      if (await cell.isVisible()) await cell.click({ button: 'right' })
      await shot(page, '0' + ++screens + '-play')
      if (await cell.locator('.mark').count()) await cell.click({ button: 'right' })
    }
    if (!vision) {
      const out = states.findIndex((s) => r.players.some((v) => v.id === s.id && !v.lives))
      if (out >= 0) {
        await btn(pages[out], '透视').click()
        if (movie) {
          await movie.switchView(pages[out])
          await delay(1250)
        }
        await shot(pages[out], '07-spectator')
        await btn(pages[out], '普通观战').click()
        vision = true
      }
    }
    const i = j === 0 ? 49 : options[Math.floor(Math.random() * options.length)]
    const target = p.locator('[data-i="' + i + '"]')
    if (mixed && k % 2 === 1) await target.tap()
    else await target.click()
    await delay(movie ? (j === 0 ? 1250 : 520) : 260)
    assert.ok(states[0].room.game.turnId !== g.turnId || states[0].room.game.phase === 'end')
  }
  assert.equal(states[0].room.game.phase, 'end')
  assert.equal(screens, 5)
} finally {
  await movie?.stop()
  await browser.close()
}
