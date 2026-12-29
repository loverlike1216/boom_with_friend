import { choose, type Ticket } from './queue.ts'
import { validLevel } from '../../packages/protocol/index.ts'
import { randomInt, randomBytes } from 'node:crypto'
import type { Server, Socket } from 'socket.io'
import { clientAddress, publicMode } from './public.ts'
import { authenticate, localIP, setAvatar } from './accounts.ts'
import { Match, shuffle, reset, validPage, type Page } from '../../packages/rules/index.ts'
import {
  version,
  validName,
  validAvatar,
  validId,
  type Cmd,
  type Player,
  type State,
  type Reply,
} from '../../packages/protocol/index.ts'

type Seat = {
  page: Page
  p: Player
  token: string
  conn?: Socket
  room?: Table
  last: number
  see: boolean
  done: Map<string, Reply>
}
type Table = { level: number; code: string; capacity: number; seats: Seat[]; host: Seat; match?: Match }
const clock = () => Math.floor(performance.now())
export function lobby(io: Server) {
  const accounts = new Map<string, Seat>()
  const sessions = new Map<string, Seat>(),
    rooms = new Map<string, Table>(),
    queue = new Map<Seat, Ticket<Seat>>()
  const until = [0, 0, 0, 0]
  let rev = 0
  const tickets = (level: number) => [...new Set(queue.values())].filter((t) => t.level === level)
  function unqueue(s: Seat) {
    const t = queue.get(s)
    if (!t) return
    t.members.forEach((m) => queue.delete(m))
    t.members.forEach(snapshot)
    recruit(t.level)
  }
  const limits = new Map<string, { ts: number; count: number }>()
  function allow(key: string, max: number, ms: number) {
    const now = clock()
    let b = limits.get(key)
    if (!b || now - b.ts >= ms) limits.set(key, (b = { ts: now, count: 0 }))
    return ++b.count <= max
  }
  function snapshot(s: Seat) {
    const t = s.room,
      m = t?.match
    const state: State = { id: s.p.id, now: clock(), revision: ++rev }
    if (t)
      state.room = {
        code: t.code,
        capacity: t.capacity,
        level: t.level,
        host: t.host.p.id,
        players: m?.players ?? t.seats.map((x) => x.p),
        game: m?.view(s.page),
      }
    const q = queue.get(s)
    if (q) {
      const { level, target } = q
      const size = tickets(level)
        .filter((t) => !t.target || t.target === target)
        .reduce((sum, t) => sum + t.members.length, 0)
      state.queue = { size, level, target, party: q.members.length, until: target ? 0 : until[level] }
    }
    if (s.see && m && t?.seats.includes(s)) {
      state.hidden = m.vision(s.p, s.page)
      state.visionArea = m.visionArea(s.p, s.page)
    }
    s.conn?.emit('state', state)
  }
  function publish(t: Table) {
    t.seats.forEach(snapshot)
  }
  function create(seats: Seat[], capacity: number, level = 1) {
    let code: string
    do {
      code = String(randomInt(100000, 1000000))
    } while (rooms.has(code))
    const t = { code, capacity, level, seats, host: seats[0] }
    rooms.set(code, t)
    seats.forEach((s) => {
      s.room = t
      s.p.ready = false
    })
    return t
  }
  function start(t: Table) {
    t.seats.forEach((s) => {
      s.page = [0, 0]
    })
    t.match = new Match(shuffle(t.seats.map((s) => s.p)), clock(), undefined, t.level)
    publish(t)
  }
  function recruit(level: number) {
    const now = clock()
    for (;;) {
      const pool = tickets(level)
      const flex = pool.filter((t) => !t.target).reduce((n, t) => n + t.members.length, 0)
      if (flex < 2) until[level] = 0
      else if (!until[level]) until[level] = now + 8000
      const group = choose(pool, !!until[level] && now >= until[level])
      if (!group) {
        pool.forEach((q) => q.members.forEach(snapshot))
        return
      }
      const members = group.flatMap((q) => q.members)
      members.forEach((s) => {
        queue.delete(s)
        if (s.room) rooms.delete(s.room.code)
      })
      until[level] = 0
      start(create(members, members.length, level))
    }
  }
  function leave(s: Seat, now: number) {
    const t = s.room!
    t.match?.quit(s.p, now)
    s.room = undefined
    s.see = false
    s.p = { id: s.p.id, avatar: s.p.avatar, name: s.p.name, online: !!s.conn, ...reset() }
    t.seats = t.seats.filter((x) => x !== s)
    if (!t.seats.length) rooms.delete(t.code)
    else {
      if (t.host === s) t.host = t.seats.find((x) => x.conn) ?? t.seats[0]
      publish(t)
    }
    snapshot(s)
  }
  function dispatch(s: Seat, c: Cmd, now: number) {
    const t = s.room,
      m = t?.match,
      p = s.p
    if (c.type === 'sync') {
      snapshot(s)
      return
    }
    if (c.type === 'cancel') {
      unqueue(s)
      snapshot(s)
      return
    }
    if (queue.has(s)) return '已在匹配中，请先取消'
    if (c.type === 'queue') {
      const level = t?.level ?? c.level ?? 1,
        target = c.target ?? 0
      if (!validLevel(level) || !Number.isInteger(target) || (target !== 0 && (target < 2 || target > 8)))
        return '档位或人数无效'
      if (t && (m || t.host !== s || !t.seats.every((a) => a.p.ready && a.conn)))
        return '请由房主在全员在线准备后发起'
      const members = t ? t.seats.slice() : [s]
      if (target && target < members.length) return '匹配人数不能少于当前队伍人数'
      if (members.some((a) => queue.has(a))) return '队员已在匹配中'
      const ticket = { members, target, level }
      members.forEach((x) => queue.set(x, ticket))
      recruit(level)
      return
    }
    if (c.type === 'avatar') {
      if (t || !validAvatar(c.avatar)) return '无法更改头像'
      setAvatar(p.id, c.avatar)
      p.avatar = c.avatar
      snapshot(s)
      return
    }
    if (c.type === 'logout') {
      if (t) return '请先退出房间'
      sessions.delete(s.token)
      accounts.delete(p.id)
      setImmediate(() => s.conn?.disconnect(true))
      return
    }
    if (c.type === 'page' && m && validPage(c.x, c.y)) {
      if (!allow('page' + s.p.id, 8, 1000)) return '移动太快'
      s.page = [c.x, c.y]
      snapshot(s)
      return
    }
    if (c.type === 'create' || c.type === 'join') {
      if (t) return '你已在房间中'
      if (c.type === 'create') {
        if (!Number.isInteger(c.capacity) || c.capacity < 2 || c.capacity > 8) return '容量应为 2 到 8 人'
        if (!validLevel(c.level ?? 1)) return '档位无效'
        publish(create([s], c.capacity, c.level ?? 1))
        return
      }
      if (!allow('join' + s.conn!.data.ip, 30, 60000)) return '尝试过多，稍后再试'
      if (c.type !== 'join' || typeof c.code !== 'string') return '房间码无效'
      const room = rooms.get(c.code)
      if (!room) return '房间码无效或已失效'
      if (queue.has(room.host)) return '该队伍正在匹配'
      if (room.match) return '本局已经开始'
      if (room.seats.length >= room.capacity) return '房间已满'
      room.seats.push(s)
      s.room = room
      p.ready = false
      publish(room)
      return
    }
    if (!t) return '请先加入房间'
    if (c.type === 'leave') {
      leave(s, now)
      return
    }
    if (c.type === 'ready' && !m && typeof c.on === 'boolean') {
      p.ready = c.on
      publish(t)
      return
    }
    if (c.type === 'start' && !m) {
      if (t.host !== s) return '仅房主可以开始'
      if (t.seats.length < 2 || !t.seats.every((a) => a.p.ready && a.conn))
        return '至少两人且全员在线准备后才能开始'
      start(t)
      return
    }
    if (c.type === 'again' && m?.g.phase === 'end') {
      t.match = undefined
      t.host = s
      for (const a of t.seats) {
        Object.assign(a.p, reset())
        a.see = false
      }
      publish(t)
      return
    }
    if (c.type === 'vision' && m && !p.lives && !p.left && typeof c.on === 'boolean') {
      s.see = c.on
      snapshot(s)
      return
    }
    if (c.type === 'open' && m) {
      const error = m.open(p, c, now)
      if (error) return error
      publish(t)
      return
    }
    return '当前状态不允许此操作'
  }
  io.use(async (socket, next) => {
    const auth = socket.handshake.auth ?? {},
      ip = clientAddress(socket.handshake.address, socket.handshake.headers['x-forwarded-for'])
    if (!ip) return next(Error('服务入口配置异常'))
    socket.data.ip = ip
    if (!publicMode && !localIP(ip)) return next(Error('此服务只允许局域网使用'))
    if (!allow('connect' + ip, 150, 10000) || auth.version !== version)
      return next(Error('连接过于频繁或版本不兼容'))
    let seat = sessions.get(auth.token)
    if (auth.token && !seat) return next(Error('SESSION_EXPIRED'))
    if (!seat) {
      if (!allow('auth' + ip, 45, 60000)) return next(Error('请求过多，请一分钟后重试'))
      try {
        if (
          publicMode &&
          auth.mode === 'code' &&
          (!allow('mail' + ip, 12, 60000) || !allow('mail-total', 120, 60000))
        )
          return next(Error('验证码请求过多，请稍后再试'))
        const info = await authenticate(auth)
        if (typeof info === 'string') {
          if (info === '验证码已发送，请查收邮箱')
            return next(Object.assign(Error(info), { data: { mailSent: true } }))
          return next(Error(info))
        }
        seat = accounts.get(info.id)
        if (seat) {
          sessions.delete(seat.token)
          seat.token = randomBytes(32).toString('base64url')
        } else
          seat = {
            page: [0, 0],
            token: randomBytes(32).toString('base64url'),
            p: { ...info, online: true, ...reset() },
            see: false,
            last: clock(),
            done: new Map(),
          }
        accounts.set(info.id, seat)
        sessions.set(seat.token, seat)
      } catch {
        return next(Error('账号服务暂不可用'))
      }
    }
    socket.data.seat = seat
    next()
  })
  io.on('connection', (socket) => {
    const s: Seat = socket.data.seat
    const old = s.conn
    s.conn = socket
    s.see = false
    s.p.online = true
    s.last = clock()
    if (old) {
      old.emit('replaced')
      old.disconnect(true)
    }
    socket.emit('welcome', { token: s.token, name: s.p.name, avatar: s.p.avatar })
    if (s.room) publish(s.room)
    else snapshot(s)
    socket.on('command', (c: Cmd, ack: unknown) => {
      const now = clock()
      if (s.conn !== socket || typeof ack !== 'function') return
      if (!allow(s.p.id, 35, 1000) || !c || !validId(c.actionId))
        return ack({ ok: false, error: '操作太快或指令无效' })
      const cached = s.done.get(c.actionId)
      if (cached) return ack(cached)
      const t = s.room
      if (t?.match?.tick(now)) publish(t)
      const error = dispatch(s, c, now),
        result = { ok: !error, error }
      if (c.type !== 'sync') {
        if (s.done.size >= 512) s.done.delete(s.done.keys().next().value!)
        s.done.set(c.actionId, result)
      }
      ack(result)
    })
    socket.on('disconnect', () => {
      if (s.conn !== socket) return
      s.conn = undefined
      s.p.online = false
      s.last = clock()
      s.see = false
      unqueue(s)
      if (s.room) publish(s.room)
    })
  })
  const timer = setInterval(() => {
    const now = clock()
    until.forEach((time, level) => {
      if (time && now >= time) recruit(level)
    })
    for (const t of rooms.values()) if (t.match?.tick(now)) publish(t)
  }, 40)
  const cleanup = setInterval(() => {
    const now = clock()
    for (const s of sessions.values())
      if (!s.conn) {
        const t = s.room
        if (
          t &&
          (((!t.match || t.match.g.phase === 'end') && now - s.last > 90000) ||
            t.seats.every((x) => !x.conn && now - x.last > 180000))
        )
          leave(s, now)
        if (!s.room && now - s.last > 600000) {
          sessions.delete(s.token)
          accounts.delete(s.p.id)
        }
      }
    for (const [key, b] of limits) if (now - b.ts > 60000) limits.delete(key)
  }, 5000)
  return () => {
    clearInterval(timer)
    clearInterval(cleanup)
  }
}
