import { chromium } from 'playwright'
import fs from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
const browser = await chromium.launch({ channel: 'chrome' })
async function run(index) {
  await delay(index * 1250)
  const p = await browser.newPage(
    index % 2
      ? { isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } }
      : { viewport: { width: 1366, height: 900 } },
  )
  let state
  p.on('websocket', (w) =>
    w.on('framereceived', ({ payload }) => {
      if (typeof payload !== 'string' || !payload.includes('["state",')) return
      state = JSON.parse(payload.slice(payload.indexOf('[')))[1]
      const r = state.room
      if (!r) return
      const { name } = r.players.find((x) => x.id === state.id)
      const g = r.game
      const visible = {
        name,
        count: r.players.length,
        g,
        who: g && r.players[g.current].name,
        players: r.players.map(({ name, lives, rank, safe, hits, timeouts, online }) => ({
          name,
          lives,
          rank,
          safe,
          hits,
          timeouts,
          online,
        })),
      }
      if (index === 0 && g?.phase === 'end') console.log('Final ranks', r.players.map((p) => p.rank).join(','))
      if (index === 0) fs.writeFileSync('.cache/mix.json', JSON.stringify(visible))
    }),
  )
  try {
    const url = process.env.URL + '/?room=' + process.env.ROOM
    await p.goto(url)
    const btn = (name) => p.getByRole('button', { name, exact: true })
    await btn('注册').click()
    await p.locator('[name=email]').fill(crypto.randomUUID() + '@example.org')
    await p.locator('[name=password]').fill(crypto.randomUUID())
    await p.getByPlaceholder('游戏 ID').fill('W' + index + Date.now().toString(36))
    await btn('注册并进入').click()
    if (process.env.PARTY && index > 0) {
      await btn('进阶').click()
      await btn('随机匹配').click()
      await p.getByLabel('匹配总人数').selectOption('8')
      await btn('开始匹配').click()
    } else {
      await btn('加入').click()
      await btn('准备').click()
    }
    console.log('Chrome ready')
    await p.locator('.board').waitFor({ timeout: 240000 })
    let last = 0
    const end = Date.now() + 720000
    while (Date.now() < end) {
      const r = state.room,
        g = r?.game
      if (g?.phase === 'end') {
        await delay(400)
        await p.screenshot({ path: 'artifacts/reports/mixed-' + process.env.COUNT + '-' + index + '.png' })
        console.log('PASS browser end')
        break
      }
      if (g?.phase === 'play' && r.players[g.current].id === state.id && last !== g.turnId) {
        const cells = g.cells.flatMap((n, i) => (n === -1 ? [i] : []))
        if (!cells.length) {
          await btn('向右').click()
          await delay(300)
          continue
        }
        await delay(750)
        await p.locator('[data-i="' + cells[Math.floor(Math.random() * cells.length)] + '"]').click()
        last = g.turnId
      }
      await delay(150)
    }
  } finally {
    await p.close()
  }
}
try {
  await Promise.all(Array.from({ length: Number(process.env.COUNT || 1) }, (_, i) => run(i)))
} finally {
  await browser.close()
}
