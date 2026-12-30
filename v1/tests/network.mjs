import { until, peer, game, current, move, compare, start, url } from './net.mjs'
import assert from 'node:assert/strict'
import { io } from 'socket.io-client'
import { setTimeout as delay } from 'node:timers/promises'
const id = Date.now().toString(36)
const peers = []
async function add(i) {
  const p = await peer('N' + id + i)
  peers.push(p)
  return p
}
async function account(auth, success) {
  const s = io(url, {
    forceNew: true,
    transports: ['websocket'],
    reconnection: false,
    auth: { version: 3, ...auth },
  })
  const result = await Promise.race([
    new Promise((r) => {
      s.once('connect_error', (e) => r(e.message))
      s.once('welcome', (w) => r(w.name))
    }),
    delay(5000, 'timeout'),
  ])
  s.close()
  assert.equal(result, success)
}
try {
  const login = {
    email: id + '@example.org',
    password: crypto.randomUUID(),
    name: '中文' + id,
    avatar: 1,
    mode: 'register',
  }
  await account(login, login.name)
  await account({ ...login, name: '啊啊啊啊啊啊啊' }, '游戏 ID 仅中英文和数字，中文算两位，最多 12 位')
  await account(
    { ...login, email: 'other' + login.email, name: login.name.toUpperCase() },
    '邮箱或游戏 ID 已被使用',
  )
  await account({ ...login, mode: 'login', password: crypto.randomUUID() }, '邮箱或密码错误')
  await account({ ...login, mode: 'login' }, login.name)
  console.log('PASS registration, duplicate canonical ID, incorrect password, login')
  const a = await add(0),
    b = await add(1),
    c = await add(2),
    d = await add(3)
  await a.send('queue')
  await a.send('queue', {}, false)
  await a.send('cancel')
  await a.send('queue')
  await b.send('queue')
  assert.ok(b.state.queue.until)
  await a.reconnect(100)
  await until(() => b.state.queue.size === 1)
  assert.equal(b.state.queue.until, 0)
  await b.send('cancel')
  await a.send('create', { capacity: 2 })
  const code = a.state.room.code
  await b.send('join', { code })
  await c.send('join', { code }, false)
  await b.send('join', { code }, false)
  await a.send('leave')
  await b.send('sync')
  assert.equal(b.state.room.host, b.state.id)
  await b.send('leave')
  await c.send('join', { code }, false)
  await d.send('create', { capacity: 2 })
  const other = d.state.room
  await a.send('create', { capacity: 3 })
  await Promise.all([b, c].map((x) => x.send('join', { code: a.state.room.code })))
  await start([a, b, c])
  await d.send('sync')
  assert.deepEqual(d.state.room, other)
  await d.send('leave')
  await d.send('join', { code: a.state.room.code }, false)
  console.log('PASS queue, cancel, disconnect, transfer, simultaneous joins, isolation')
  const group = [a, b, c],
    first = current(group),
    old = move(first, 0),
    actionId = crypto.randomUUID(),
    initial = game(first)
  await first.send('vision', { on: true }, false)
  await group.find((x) => x !== first).send('open', old, false)
  await first.send('open', { ...old, x: 1e16 }, false)
  await Promise.all([first.send('open', { ...old, actionId }), first.send('open', { ...old, actionId })])
  await first.send('open', old, false)
  await compare(group)
  assert.equal(game(a).turnId, 2)
  assert.equal(game(a).cells[0], 0)
  const actor = current(group),
    g = game(actor),
    t = Date.now()
  await actor.reconnect(500)
  assert.equal(game(actor).deadline, g.deadline)
  await actor.send('page', { x: -1, y: -1 })
  assert.ok(game(actor).cells.at(-1) >= 0)
  await actor.send('page', { x: 0, y: 0 })
  await until(() => game(actor).turnId === 3, 33000)
  const elapsed = Date.now() - t
  assert.ok(elapsed > 28000 && elapsed < 32000)
  await actor.send('open', { ...move(actor), turnId: 2 }, false)
  await compare(group)
  assert.deepEqual(game(actor).cells, g.cells)
  assert.equal(actor.state.room.players[g.current].timeouts, 1)
  console.log('PASS duplicate, stale, cross-page first zero, real timeout ms', elapsed)
  let checked = false
  while (game(a).phase === 'play') {
    const x = current(group),
      v = game(x)
    if (!v.cells.includes(-1)) {
      await Promise.all(group.map((p) => p.send('page', { x: v.page[0] + 1, y: 0 })))
      continue
    }
    const choices = v.cells.flatMap((n, i) => (n < 0 ? [i] : []))
    await x.send('open', move(x, choices[Math.floor(Math.random() * choices.length)]))
    await until(() => group.every((p) => game(p).phase === 'end' || game(p).turnId !== v.turnId))
    if (!checked && game(x).phase === 'play' && !x.state.room.players.find((p) => p.id === x.state.id).lives) {
      assert.ok(!x.state.hidden && !x.state.visionArea)
      await x.send('vision', { on: true })
      assert.ok(Array.isArray(x.state.hidden) && Array.isArray(x.state.visionArea))
      await compare(group)
      for (const p of group) if (p !== x) assert.ok(!p.state.hidden && !p.state.visionArea)
      await x.send('vision', { on: false })
      assert.ok(!x.state.hidden)
      checked = true
    }
    await delay(110)
  }
  assert.ok(checked)
  await compare(group)
  await a.send('again')
  await start(group)
  assert.notEqual(game(a).matchId, initial.matchId)
  await a.send('leave')
  await b.send('leave')
  await c.send('sync')
  assert.equal(game(c).phase, 'end')
  console.log('PASS vision, hidden isolation, ranking, rematch, resignation')
} finally {
  peers.forEach((a) => a.s.close())
}
