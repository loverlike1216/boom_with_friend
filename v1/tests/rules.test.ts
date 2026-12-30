import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, shuffle, reset } from '../packages/rules/index.ts'
import { N, W, type Player, type Game } from '../packages/protocol/index.ts'
import { worldNotes } from '../apps/client/src/notes.ts'
export const people = (n: number): Player[] =>
  Array.from({ length: n }, (_, i) => ({ id: '' + i, name: 'ABCDEFGH'[i], online: true, avatar: i, ...reset() }))
function click(g: Game, i: number) {
  return { turnId: g.turnId, matchId: g.matchId, boardId: g.boardId, x: i % W, y: Math.floor(i / W) }
}
const field = new Set([3, 12, 21, 30, 39, 48, 57, 66, 75, 84, 93, 102, 15, 24, 33, 42, 51, 60, 69, 78])
function fixed() {
  const p = people(3),
    m = new Match(p, 0, (x, y) => x < 0 || y < 0 || x >= 9 || y >= 12 || field.has(y * 9 + x)),
    g = m.g
  assert.ok(m.open(p[0], click(g, 10), 2999))
  assert.equal(m.tick(3000), true)
  return { m, p, g }
}
test('A B C 强制七步，个人笔记与透视', () => {
  const { m, p, g } = fixed()
  const data = new Map<string, string>(),
    store = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => {
        data.set(k, v)
      },
    }
  const notes = (s: typeof store, id: string, g: Game, i?: number) => {
    const flags = worldNotes(s, id, g, i === undefined ? undefined : (i % 9) + ',' + Math.floor(i / 9))
    return new Set(
      [...flags].map((k) => {
        const [x, y] = k.split(',').map(Number)
        return y * 9 + x
      }),
    )
  }
  const play = (a: number, i: number) => assert.equal(m.open(p[a], click(g, i), g.deadline - 1000), '')
  const check = (a: number, h: string) => {
    assert.equal(g.current, a)
    assert.equal(p.map((x) => x.lives).join(''), h)
  }
  play(0, 10)
  check(1, '333')
  assert.equal(g.cells[10], 0)
  assert.equal(g.cells[11], 3)
  assert.equal(g.cells.filter((x) => x >= 0).length, 36)
  const due = g.deadline
  notes(store, 'A', g, 3)
  notes(store, 'C', g, 12)
  assert.deepEqual([...notes(store, 'A', g)], [3])
  assert.deepEqual([...notes(store, 'B', g)], [])
  assert.deepEqual([...notes(store, 'C', g)], [12])
  assert.equal(g.deadline, due)
  play(1, 3)
  check(2, '323')
  assert.equal(g.cells[3], 9)
  assert.equal(notes(store, 'A', g).size, 0)
  const late = click(g, 4),
    cells = g.cells.slice()
  notes(store, 'C', g, 21)
  assert.ok(!m.tick(g.deadline - 1))
  assert.ok(m.tick(g.deadline))
  check(0, '322')
  assert.deepEqual(g.cells, cells)
  assert.ok(m.open(p[2], late, g.deadline - 29999))
  play(0, 4)
  play(1, 12)
  play(2, 5)
  play(0, 6)
  check(1, '312')
  play(1, 21)
  check(2, '302')
  assert.equal(p[1].rank, 3)
  assert.equal(m.vision(p[1], [0, 0])?.length, 17)
  assert.ok(!m.vision(p[0], [0, 0]) && !m.vision(p[2], [0, 0]))
  m.tick(g.deadline)
  play(0, 13)
  play(2, 30)
  assert.equal(g.phase, 'end')
  assert.deepEqual(
    p.map((x) => x.rank),
    [1, 3, 2],
  )
  assert.equal(g.turnId, 11)
  assert.equal(g.deadline, 0)
  assert.ok(!m.tick(Infinity))
})
test('边界时间，首人超时，重复与旧棋盘，跨区继续', () => {
  for (const dt of [-1, 0, 1]) {
    const { m, p, g } = fixed()
    const t = g.deadline + dt,
      move = click(g, 0)
    m.tick(t)
    assert.equal(!!m.open(p[0], move, t), dt >= 0)
    assert.equal(p[0].timeouts, Number(dt >= 0))
    if (dt >= 0) {
      assert.ok(!m.open(p[1], click(g, 0), t))
      assert.equal(g.cells[0], 0)
    }
    const j = g.current,
      hit = click(g, 3),
      time = g.deadline + dt
    m.tick(time)
    assert.equal(!!m.open(p[j], hit, time), dt >= 0)
    assert.ok(m.open(p[j], hit, time))
    assert.equal(p[j].lives, 2)
    assert.equal(p[j].hits, Number(dt < 0))
    assert.equal(m.tick(time), false)
  }
  const { m, p, g } = fixed()
  while (g.cells.some((n, i) => n === -1 && !field.has(i))) {
    const i = g.cells.findIndex((x, j) => x === -1 && !field.has(j))
    assert.equal(m.open(p[g.current], click(g, i), g.deadline - 1), '')
  }
  assert.equal(g.boardId, 1)
  assert.ok(m.open(p[g.current], { ...click(g, 3), boardId: 2 }, g.deadline - 1))
  assert.equal(m.open(p[g.current], { ...click(g, 0), x: 9 }, g.deadline - 1), '')
  assert.equal(m.view([1, 0]).cells[0], 9)
})
test('ID 权重和混排', async () => {
  const { validName } = await import('../packages/protocol/index.ts')
  for (const n of ['a', '123456789ABC', '一二三四五六', '小队Boom1234']) assert.ok(validName(n))
  for (const n of ['', '一二三四五六七', '小队Boom12345', 'ABC def', 'ABC_']) assert.ok(!validName(n))
})
test('1050 局，种子 1..1050，每种人数 150 局', () => {
  for (let seed = 1; seed <= 1050; seed++) {
    let x = seed
    const rand = (n: number) => Math.floor(((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296) * n)
    const p = shuffle(people(2 + (seed % 7)), rand)
    const mines = new Set<string>()
    const m = new Match(p, 0, (a, b) => {
        if (rand(108) < 20) {
          mines.add(a + ',' + b)
          return true
        }
        return false
      }),
      g = m.g
    const trace: number[] = []
    try {
      m.tick(3000)
      const hits = new Set<string>()
      let page = 0
      while (g.phase === 'play') {
        const v = m.view([page, 0])
        const choices = v.cells.flatMap((n, i) => (n === -1 ? [i] : []))
        if (!choices.length) {
          page++
          continue
        }
        const j = !trace.length ? [0, 8, 9, 107, 37, 99][seed % 6] : choices[rand(choices.length)]
        const who = p[g.current],
          turn = g.turnId
        trace.push(page * N + j)
        assert.ok(trace.length < 1000)
        const move = click(g, j)
        move.x += page * W
        const key = move.x + ',' + move.y
        assert.equal(m.open(who, move, g.deadline - 1), '')
        if (mines.has(key)) {
          assert.ok(!hits.has(key))
          hits.add(key)
        }
        const cells = m.view([page, 0]).cells
        if (turn === 1) assert.equal(cells[j], 0)
        if (cells[j] < 9) {
          let count = 0
          for (let a = -1; a <= 1; a++)
            for (let b = -1; b <= 1; b++) {
              if (mines.has(move.x + a + ',' + (move.y + b))) count++
              if (!cells[j] && (j % 9) + a >= 0 && (j % 9) + a < 9 && move.y + b >= 0 && move.y + b < 12)
                assert.ok(cells[j + a + b * 9] !== -1)
            }
          assert.equal(cells[j], count)
        }
        assert.ok(p.every((a) => a.lives >= 0))
        assert.equal(g.turnId, turn + (g.deadline ? 1 : 0))
        if (g.deadline) assert.ok(p[g.current].lives)
      }
      assert.equal(new Set(p.map((a) => a.rank)).size, p.length)
      assert.equal(p.filter((a) => a.lives).length, 1)
      assert.equal(p.filter((a) => a.rank === 1).length, 1)
    } catch (e) {
      console.error({ seed, trace })
      throw e
    }
  }
})
test('四档计时、逐次淘汰和五人下限', () => {
  for (const [level, base] of [60000, 30000, 20000, 12000].entries()) {
    const p = people(8),
      m = new Match(p, 0, undefined, level),
      g = m.g
    let now = 3000
    m.tick(now)
    for (let i = 0; i < 7; i++) {
      assert.equal(g.duration, (base * (10 - Math.min(5, i))) / 10)
      assert.equal(g.deadline - now, g.duration)
      now += 27
      m.quit(p[g.current], now)
    }
    assert.equal(g.phase, 'end')
  }
})
test('相同地图独立时长，亮区恰等于上一次新增公开格', () => {
  const maps: Game['opened'][] = []
  for (let level = 0; level < 4; level++) {
    const p = people(3),
      m = new Match(p, 0, (x, y) => x < 0 || y < 0 || x > 8 || y > 11 || field.has(y * 9 + x), level)
    m.tick(3000)
    assert.equal(m.open(p[0], click(m.g, 10), 3001), '')
    assert.equal(m.g.recent.length, 36)
    assert.equal(m.open(p[1], click(m.g, 3), 3002), '')
    assert.deepEqual(m.g.recent, ['3,0'])
    maps.push(m.g.opened)
  }
  maps.forEach((v) => assert.deepEqual(v, maps[0]))
})
