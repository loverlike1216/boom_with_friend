import { peer, compare, game, until, move, current } from './net.mjs'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
const all = []
const id = Date.now().toString(36)
try {
  for (let i = 0; i < 9; i++) all.push(await peer('T' + id + i))
  const [host, b, c, ...rest] = all,
    party = [host, b, c],
    eight = all.slice(0, 8)
  for (const level of [0, 1, 2, 3]) {
    await host.send('create', { capacity: 8, level })
    const code = host.state.room.code
    for (const m of [b, c]) await m.send('join', { code })
    await host.send('queue', { target: 8 }, false)
    await Promise.all(party.map((p) => p.send('ready', { on: true })))
    await b.send('queue', { target: 8 }, false)
    await host.send('queue', { target: 2 }, false)
    await host.send('queue', { target: 8 })
    await rest[5].send('join', { code }, false)
    await until(() => party.every((p) => p.state.queue?.party === 3))
    await b.send('cancel')
    await until(() => party.every((p) => !p.state.queue))
    await host.send('queue', { target: 8 })
    await c.reconnect()
    await until(() => party.every((p) => !p.state.queue))
    await host.send('queue', { target: 8 })
    await rest[5].send('queue', { target: 8, level: (level + 1) % 4 })
    for (const m of rest.slice(0, 4)) await m.send('queue', { target: 8, level })
    await delay(120)
    assert.equal(host.state.queue.size, 7)
    await rest[4].send('queue', { target: 0, level })
    await until(() => eight.every((a) => game(a)?.phase === 'play'))
    assert.equal(rest[5].state.queue.size, 1)
    await rest[5].send('cancel')
    await compare(eight)
    assert.equal(host.state.room.level, level)
    const base = [60000, 30000, 20000, 12000][level]
    assert.equal(game(host).duration, base)
    const a = current(eight)
    await a.send('open', move(a, 10))
    await compare(eight)
    assert.ok(game(host).recent.length >= 9)
    let group = eight.slice()
    while (group.length > 1) {
      const p = current(group)
      await p.send('leave')
      group = group.filter((x) => x !== p)
      await compare(group)
      if (group.length >= 2)
        assert.equal(game(group[0]).duration, (base * (10 - Math.min(5, 8 - group.length))) / 10)
    }
    assert.equal(game(group[0]).phase, 'end')
    await group[0].send('leave')
    console.log('PASS', level, '3+4+1=8, cancellation, reconnect, level isolation, all time reductions')
  }
  await host.send('queue', { target: 2, level: 3 })
  await b.send('queue', { target: 2, level: 3 })
  await until(() => game(host)?.phase === 'play')
  await host.send('leave')
  await b.send('leave')
  await host.send('queue')
  const t = Date.now()
  await b.send('queue')
  await until(() => !!host.state.room, 10500)
  assert.ok(Date.now() - t >= 7900)
  console.log('PASS fixed two and flexible queue elapsed', Date.now() - t)
} finally {
  all.forEach((p) => p.s.close())
}
