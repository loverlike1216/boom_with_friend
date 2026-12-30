// Loopback only. Count application state frames, never persist frame contents.
import { peer, current, move, game, until, compare } from './net.mjs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
const port = 39562
const proc = spawn(process.execPath, ['apps/server/dist/server.cjs'], {
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: {
    ...process.env,
    HOST: '127.0.0.1',
    PORT: String(port),
    DB_FILE: '.cache/usage-' + randomUUID() + '.sqlite',
    REQUIRE_PUBLIC: '0',
    PUBLIC_ORIGIN: '',
    TRUST_PROXY: '0',
  },
})
const players = []
const seconds = new Map()
let bytes = 0,
  frames = 0,
  moves = 0
try {
  await once(proc.stdout, 'data')
  for (let i = 0; i < 8; i++) {
    const a = await peer('Profile' + i, 'http://127.0.0.1:' + port)
    players.push(a)
  }
  await Promise.all(players.map((a) => a.send('queue', { level: 3, target: 8 })))
  await until(() => players.every((a) => game(a)?.phase === 'play'))
  const start = performance.now()
  for (const a of players)
    a.s.on('state', (s) => {
      const n = Buffer.byteLength(JSON.stringify(s))
      const bucket = Math.floor((performance.now() - start) / 1000)
      seconds.set(bucket, (seconds.get(bucket) ?? 0) + n)
      bytes += n
      frames++
    })
  while (game(players[0]).phase === 'play') {
    const actor = current(players),
      g = game(actor)
    const cells = g.cells.flatMap((n, i) => (n === -1 ? [i] : []))
    if (!cells.length) {
      await Promise.all(players.map((p) => p.send('page', { x: g.page[0] + 1, y: 0 })))
      continue
    }
    await delay(350)
    await actor.send('open', move(actor, cells[Math.floor(Math.random() * cells.length)]))
    await until(() => players.every((p) => game(p).turnId !== g.turnId || game(p).phase === 'end'))
    moves++
    if (moves % 20 === 0) await compare(players)
  }
  await compare(players)
  assert.deepEqual(players[0].state.room.players.map((p) => p.rank).sort(), [1, 2, 3, 4, 5, 6, 7, 8])
  const duration = (performance.now() - start) / 1000
  console.log(
    'PASS',
    JSON.stringify({
      players: 8,
      moves,
      frames,
      bytes,
      duration,
      meanMbps: (8 * bytes) / duration / 1e6,
      maxFixedOneSecondMbps: (Math.max(...seconds.values()) * 8) / 1e6,
    }),
  )
} finally {
  players.forEach((p) => p.s.close())
  if (proc.exitCode === null) proc.kill()
}
