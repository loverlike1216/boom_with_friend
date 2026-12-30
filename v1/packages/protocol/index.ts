export const version = 3,
  W = 9,
  H = 12,
  N = W * H,
  MINES = 20,
  TURN = 30000
export const levels = ['入门', '简单', '进阶', '困难'] as const
export const seconds = [60, 30, 20, 12] as const
export const validLevel = (n: number) => Number.isInteger(n) && n >= 0 && n < 4
export function turnLength(level: number, eliminated: number) {
  return seconds[level] * 100 * (10 - Math.min(5, eliminated))
}
export type Player = {
  id: string
  name: string
  avatar: number
  online: boolean
  ready: boolean
  lives: number
  safe: number
  hits: number
  timeouts: number
  rank: number
  left: boolean
}
export type Game = {
  matchId: string
  boardId: number
  turnId: number
  current: number
  deadline: number
  phase: 'countdown' | 'play' | 'end'
  duration: number
  opened: [number, number, number][]
  recent: string[]
  origin?: [number, number]
  cells: number[]
  events: string[]
  page: [number, number]
  last: [number, number]
}
export type Room = { code: string; capacity: number; level: number; host: string; players: Player[]; game?: Game }
export type State = {
  id: string
  revision: number
  now: number
  room?: Room
  queue?: { size: number; until: number; target: number; level: number; party: number }
  hidden?: number[]
  visionArea?: string[]
}
export type Move = Pick<Game, 'matchId' | 'boardId' | 'turnId'> & { x: number; y: number }
export type Cmd = (
  | ({ type: 'open' } & Move)
  | { type: 'join'; code: string }
  | { type: 'create'; capacity: number; level?: number }
  | { type: 'queue'; target?: number; level?: number }
  | { type: 'ready' | 'vision'; on: boolean }
  | { type: 'start' | 'again' | 'leave' | 'cancel' | 'sync' }
  | { type: 'avatar'; avatar: number }
  | { type: 'page'; x: number; y: number }
  | { type: 'logout' }
) & { actionId: string }
export type Reply = { ok: boolean; error?: string }
export const validId = (s: unknown) => typeof s === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(s)
export const weight = (s: string) => [...s].reduce((v, c) => v + (/\p{Script=Han}/u.test(c) ? 2 : 1), 0)
export const validName = (s: unknown): s is string =>
  typeof s === 'string' && /^[\p{Script=Han}a-zA-Z0-9]+$/u.test(s) && weight(s) <= 12
export const validAvatar = (a: number) => Number.isInteger(a) && a >= 0 && a < 6
export function next(players: Player[], current: number) {
  for (let i = 1; i <= players.length; i++) {
    const j = (current + i) % players.length
    if (players[j].lives) return j
  }
  throw Error('无存活玩家')
}
