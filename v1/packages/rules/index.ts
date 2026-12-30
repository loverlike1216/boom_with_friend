import { randomInt, randomUUID } from 'node:crypto'
import { W, H, N, turnLength, next, type Player, type Game, type Move } from '../protocol/index.ts'
export type Rand = (max: number) => number
export function shuffle<T>(items: T[], rand: Rand = randomInt) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = rand(i + 1)
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}
export const reset = () => ({ lives: 3, hits: 0, safe: 0, timeouts: 0, rank: 0, left: false, ready: false })
const key = (x: number, y: number) => x + ',' + y
const blank = (): number[] => Array(N).fill(-1)
export type Page = [number, number]
export const validPage = (x: number, y: number) => [x, y].every((n) => Number.isInteger(n) && Math.abs(n) < 1e12)
export class Match {
  readonly g: Game
  private mines = new Map<string, boolean>()
  private revealed = new Map<string, number>()
  constructor(
    readonly players: Player[],
    now: number,
    private sample = (x: number, y: number) => randomInt(108) < 20,
    readonly level = 1,
  ) {
    players.forEach((p) => Object.assign(p, reset()))
    this.g = {
      phase: 'countdown',
      matchId: randomUUID(),
      boardId: 1,
      turnId: 0,
      current: 0,
      deadline: now + 3000,
      cells: blank(),
      duration: turnLength(level, 0),
      opened: [],
      recent: [],
      events: ['座次已确定，准备出发'],
      page: [0, 0],
      last: [0, 0],
    }
  }
  private hazard(x: number, y: number) {
    const k = key(x, y)
    if (!this.mines.has(k)) this.mines.set(k, this.sample(x, y))
    return this.mines.get(k)!
  }
  private record(s: string) {
    this.g.events = [s, ...this.g.events].slice(0, 16)
  }
  private advance(now: number) {
    const g = this.g
    g.current = next(this.players, g.current)
    g.turnId++
    g.duration = turnLength(this.level, this.players.filter((p) => !p.lives).length)
    g.deadline = now + g.duration
  }
  private finish(p: Player, now: number, quit = false) {
    const g = this.g
    if (!p.lives) {
      const alive = this.players.filter((a) => a.lives)
      p.rank = alive.length + 1
      this.record(p.name + (quit ? ' 放弃比赛' : ' 已淘汰') + ' · 第 ' + p.rank + ' 名')
      if (alive.length === 1) {
        alive[0].rank = 1
        g.phase = 'end'
        g.deadline = 0
        this.record(alive[0].name + ' 赢得本局')
        return
      }
    }
    if (this.players[g.current] !== p) return
    if (g.phase === 'countdown') {
      g.current = next(this.players, g.current)
      return
    }
    this.advance(now)
  }
  tick(now: number) {
    const g = this.g
    if (g.phase === 'end' || now < g.deadline) return false
    if (g.phase === 'countdown') {
      g.phase = 'play'
      g.turnId = 1
      g.duration = turnLength(this.level, this.players.filter((p) => !p.lives).length)
      g.deadline = now + g.duration
    } else {
      const p = this.players[g.current]
      p.timeouts++
      p.lives--
      this.record(p.name + ' 超时 −1 · 剩 ' + p.lives + ' 命')
      this.finish(p, now)
    }
    return true
  }
  quit(p: Player, now: number) {
    if (p.lives && this.g.phase !== 'end') {
      p.left = true
      p.lives = 0
      this.finish(p, now, true)
    }
  }
  view(page: Page): Game {
    const cells = Array.from(
      { length: N },
      (_, i) => this.revealed.get(key(page[0] * W + (i % W), page[1] * H + Math.floor(i / W))) ?? -1,
    )
    return { ...this.g, page, cells }
  }
  vision(p: Player, page: Page) {
    if (!this.players.includes(p) || p.lives || p.left || !this.revealed.size) return
    const hidden: number[] = []
    this.view(page).cells.forEach((n, i) => {
      if (n < 0 && this.hazard(page[0] * W + (i % W), page[1] * H + Math.floor(i / W))) hidden.push(i)
    })
    return hidden
  }
  visionArea(p: Player, page: Page) {
    if (!this.players.includes(p) || p.lives || p.left || !this.revealed.size) return
    const hidden: string[] = []
    for (let y = (page[1] - 1) * H; y < (page[1] + 2) * H; y++)
      for (let x = (page[0] - 1) * W; x < (page[0] + 2) * W; x++) {
        const k = key(x, y)
        if (!this.revealed.has(k) && this.hazard(x, y)) hidden.push(k)
      }
    return hidden
  }
  private reveal(x: number, y: number, value: number) {
    this.revealed.set(key(x, y), value)
    this.g.opened.push([x, y, value])
    this.g.recent.push(key(x, y))
  }
  open(p: Player, m: Move, now: number) {
    const g = this.g
    if (
      g.phase !== 'play' ||
      now >= g.deadline ||
      g.matchId !== m.matchId ||
      g.turnId !== m.turnId ||
      g.boardId !== m.boardId
    )
      return '回合已过期或尚未开始'
    if (p !== this.players[g.current] || !p.lives) return '还没轮到你'
    const { x, y } = m
    if (
      !Number.isSafeInteger(x) ||
      !Number.isSafeInteger(y) ||
      !validPage(Math.floor(x / W), Math.floor(y / H)) ||
      this.revealed.has(key(x, y))
    )
      return '请选择未开的格子'
    if (!this.revealed.size) {
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) this.mines.set(key(x + dx, y + dy), false)
    }
    g.recent = []
    g.origin = [x, y]
    const pos = ' (' + x + ',' + y + ')'
    if (this.hazard(x, y)) {
      this.reveal(x, y, 9)
      p.hits++
      p.lives--
      this.record(p.name + ' 踩雷 −1 · 剩 ' + p.lives + ' 命' + pos)
    } else {
      const work: Page[] = [[x, y]]
      while (work.length) {
        const [a, b] = work.pop()!,
          k = key(a, b)
        if (this.revealed.has(k)) continue
        const nearby: Page[] = []
        let count = 0
        for (let dx = -1; dx <= 1; dx++)
          for (let dy = -1; dy <= 1; dy++)
            if (dx || dy) {
              if (this.hazard(a + dx, b + dy)) count++
              nearby.push([a + dx, b + dy])
            }
        this.reveal(a, b, count)
        if (!count) work.push(...nearby)
      }
      p.safe++
      this.record(p.name + ' 安全开格' + pos)
    }
    g.last = [Math.floor(x / W), Math.floor(y / H)]
    g.cells = this.view([0, 0]).cells
    this.finish(p, now)
    return ''
  }
}
