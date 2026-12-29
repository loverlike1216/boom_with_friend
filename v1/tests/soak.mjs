import { until, peer, game, current, move, compare, start, url } from './net.mjs'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
const began = Date.now(),
  stats = { games: 0, moves: 0, reconnects: 0, comparisons: 0, unexpected: 0 }
const as = await Promise.all(
  Array.from({ length: 8 }, async (_, i) => {
    await delay(Math.floor(i / 2) * 850)
    return peer('P' + Date.now().toString(36) + i, i % 2 ? process.env.LAN || url : url)
  }),
)
const report = () => console.log(new Date().toISOString(), (Date.now() - began) / 1000, JSON.stringify(stats))
const timer = setInterval(report, 60000)
try {
  await Promise.all(as.map((a) => a.send('queue', { level: 3, target: 8 })))
  await until(() => as.every((a) => game(a)?.phase === 'play'))
  do {
    if (stats.games) {
      await as[0].send('again')
      await start(as)
    }
    while (game(as[0]).phase === 'play') {
      const count = as[0].state.room.players.filter((p) => !p.lives).length
      assert.equal(game(as[0]).duration, 1200 * (10 - Math.min(count, 5)))
      const a = current(as),
        g = game(a)
      if (stats.moves % 83 === 1) {
        await a.reconnect(330)
        assert.equal(game(a).deadline, g.deadline)
        stats.reconnects++
      }
      if (!g.cells.includes(-1)) {
        await Promise.all(as.map((p) => p.send('page', { x: g.page[0] + 1, y: 0 })))
        continue
      }
      const choices = g.cells.flatMap((x, i) => (x === -1 ? [i] : []))
      await delay(65 + Math.random() * 95)
      await a.send('open', move(a, choices[Math.floor(Math.random() * choices.length)]))
      await until(() => as.every((x) => game(x).turnId !== g.turnId || game(x).phase === 'end'))
      stats.moves++
      if (stats.moves % 15 === 0) {
        await compare(as)
        stats.comparisons++
      }
    }
    await compare(as)
    stats.comparisons++
    assert.deepEqual(as[0].state.room.players.map((p) => p.rank).sort(), [1, 2, 3, 4, 5, 6, 7, 8])
    stats.games++
    stats.unexpected = as.reduce((n, a) => n + a.errors, 0)
    if (stats.games === 1) report()
  } while (Date.now() - began < Number(process.env.DURATION || 1800000))
  console.log('PASS')
  report()
} finally {
  clearInterval(timer)
  as.forEach((a) => a.s.close())
}
