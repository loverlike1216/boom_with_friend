import { io } from 'socket.io-client'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
export const url = process.env.URL || 'http://127.0.0.1:3210'
export async function until(fn, ms = 6000) {
  const end = Date.now() + ms
  while (!fn()) {
    if (Date.now() > end) throw Error('等待超时 ' + fn.toString())
    await delay(10)
  }
}
export async function peer(name, addr = url) {
  const auth = {
    name,
    avatar: 0,
    version: 3,
    mode: 'register',
    email: crypto.randomUUID() + '@example.org',
    password: crypto.randomUUID(),
  }
  const s = io(addr, { transports: ['websocket'], forceNew: true, auth, reconnection: false })
  const a = {
    s,
    auth,
    name,
    state: null,
    errors: 0,
    async send(type, payload = {}, ok = true) {
      const res = await s.timeout(5000).emitWithAck('command', { actionId: crypto.randomUUID(), type, ...payload })
      assert.equal(res.ok, ok, type + ' ' + (res.error || ''))
      return res
    },
    async reconnect(ms = 150) {
      const rev = a.state.revision
      s.disconnect()
      await delay(ms)
      s.connect()
      await until(() => a.state.revision > rev)
    },
  }
  s.on('welcome', (w) => {
    delete auth.password
    delete auth.email
    auth.token = w.token
  })
  s.on('disconnect', (reason) => {
    if (reason !== 'io client disconnect') a.errors++
  })
  s.on('state', (state) => {
    const p = state.room?.players.find((x) => x.id === state.id)
    if (p?.lives || !p) assert.ok(!('hidden' in state) && !('visionArea' in state))
    assert.doesNotMatch(JSON.stringify(state), /["](token|seed|flags|notes|mines|layout)["]/)
    a.state = state
  })
  await until(() => a.state)
  return a
}
export const game = (a) => a.state.room.game
export const current = (as) => as.find((a) => a.state.id === as[0].state.room.players[game(as[0]).current].id)
export function move(a, index = game(a).cells.indexOf(-1)) {
  const { matchId, boardId, turnId } = game(a)
  return {
    matchId,
    boardId,
    turnId,
    x: game(a).page[0] * 9 + (index % 9),
    y: game(a).page[1] * 12 + Math.floor(index / 9),
  }
}
export async function compare(as) {
  await Promise.all(as.map((a) => a.send('sync')))
  for (const a of as) assert.deepEqual(a.state.room, as[0].state.room)
}
export async function start(as) {
  await Promise.all(as.map((a) => a.send('ready', { on: true })))
  await as[0].send('start')
  await until(() => as.every((a) => game(a)?.phase === 'play'))
}
