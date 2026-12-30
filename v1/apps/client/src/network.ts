import { io, type Socket } from 'socket.io-client'
import { useSyncExternalStore } from 'react'
import { version, type State, type Cmd, type Reply } from '../../../packages/protocol'
type Command<T = Cmd> = T extends Cmd ? Omit<T, 'actionId'> : never
export const native = location.hostname === 'boom.localhost'
// A release must never send credentials to a remembered development server.
const builtOrigin = import.meta.env.VITE_PUBLIC_ORIGIN as string | undefined
export const managed = native ? !!builtOrigin : location.protocol === 'https:'
function resolveEndpoint() {
  if (!native) return location.origin
  if (!builtOrigin) return localStorage.getItem('endpoint') || ''
  const origin = validate(builtOrigin)
  if (!origin.startsWith('https://')) throw Error('正式版需要 HTTPS')
  return origin
}
export const endpoint = resolveEndpoint()
export function roomCode(raw: string) {
  const value = raw.trim()
  if (/^\d{0,6}$/.test(value)) return value
  try {
    const u = new URL(value)
    if (u.origin === endpoint && !u.username && !u.password && u.pathname === '/')
      return u.searchParams.get('room')?.match(/^\d{6}$/)?.[0] ?? ''
  } catch {}
  return ''
}
export function validate(raw: string) {
  const u = new URL(raw.trim())
  if (u.username || u.password || u.pathname !== '/' || u.search || u.hash)
    throw Error('只填写协议、主机和端口')
  if (
    u.protocol === 'https:' ||
    (u.protocol === 'http:' &&
      /^(localhost|127\.0\.0\.1|10\..*|192\.168\..*|172\.(1[6-9]|2\d|3[01])\..*)$/.test(u.hostname) &&
      !/[a-z]/i.test(u.hostname.replace('localhost', '')))
  )
    return u.origin
  throw Error('局域网请填内网 IP，公网请使用 HTTPS')
}
// The host page never opens a player session. Two local tabs can play with independent accounts.
export function connectionInput(raw: string) {
  const s = raw.trim()
  const u = new URL(
    /^\d+\.\d+\.\d+\.\d+(?::\d+)?$/.test(s) ? 'http://' + s + (s.includes(':') ? '' : ':3210') : s,
  )
  const room = /^\?room=(\d{6})$/.exec(u.search)?.[1] || ''
  if (room) u.search = ''
  return { origin: validate(u.href), room }
}
const query = new URLSearchParams(location.search)
const localWeb = !native && !managed
export const hostPage = localWeb && query.get('lan') === '1'
export const secondSeat = localWeb && query.get('seat') === '2'
const savedInvite = native && !managed ? sessionStorage.getItem('join:' + endpoint) : null
if (savedInvite) sessionStorage.removeItem('join:' + endpoint)
export const invite = (savedInvite || query.get('room'))?.match(/^\d{6}$/)?.[0] || ''
const sessionKey = (secondSeat ? 'seat2:' : 'session:') + endpoint
let conn: Socket | undefined,
  rev = -1
const subscribers = new Set<() => void>()
let model = {
  user: undefined as undefined | { name: string; avatar: number },
  codeUntil: 0,
  pending: false,
  status: '待连接',
  online: false,
  state: undefined as State | undefined,
  offset: 0,
  toast: '',
}
function update(change: Partial<typeof model>) {
  model = { ...model, ...change }
  subscribers.forEach((f) => f())
}
function subscribe(f: () => void) {
  subscribers.add(f)
  return () => {
    subscribers.delete(f)
  }
}
export const useNetwork = () => useSyncExternalStore(subscribe, () => model)
let timer: number
export function notice(toast: string) {
  update({ toast })
  clearTimeout(timer)
  timer = window.setTimeout(() => update({ toast: '' }), 3500)
}
export async function send(cmd: Command) {
  if (!conn?.connected) {
    notice(managed ? '正在恢复连接，请稍后重试' : '尚未连接，请检查服务地址')
    return false
  }
  const data = {
    ...cmd,
    actionId: Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
      n.toString(16).padStart(8, '0'),
    ).join(''),
  }
  const s = conn
  for (let i = 0; i < 2 && s.connected; i++) {
    try {
      const then = performance.now()
      const r: Reply = await s.timeout(2500).emitWithAck('command', data)
      if (cmd.type === 'sync' && model.state && performance.now() - then < 1500)
        update({ offset: model.state.now - (performance.now() + then) / 2 })
      if (!r.ok) notice(r.error || '请求被拒绝')
      return r.ok
    } catch {}
  }
  if (cmd.type !== 'sync') {
    notice('网络延迟，正在同步')
    void send({ type: 'sync' })
  }
  return false
}
export async function logout() {
  if (await send({ type: 'logout' })) {
    localStorage.removeItem(sessionKey)
    location.reload()
  }
}
export function connect(input?: Record<string, unknown>) {
  if (!endpoint) {
    notice('请先在连接设置中填写服务地址')
    return
  }
  if (!input && !localStorage.getItem(sessionKey)) {
    update({ status: '请登录' })
    return
  }
  conn?.removeAllListeners()
  conn?.close()
  update({ pending: true, status: '连接中…', online: false })
  const auth: Record<string, unknown> = { version, ...(input ?? { token: localStorage.getItem(sessionKey) }) }
  const s = (conn = io(endpoint, {
    auth,
    transports: ['websocket'],
    timeout: 8500,
    reconnectionDelayMax: 4000,
  }))
  let signedIn = false
  const timeout = window.setTimeout(() => {
    if (conn !== s || signedIn || !input) return
    s.disconnect()
    update({ pending: false, status: '请求超时，请重试' })
  }, 25000)
  s.on('connect', () => {
    rev = -1
    update({ online: true, status: '已连接' })
    void send({ type: 'sync' })
  })
  s.on('welcome', (w) => {
    signedIn = true
    clearTimeout(timeout)
    delete auth.password
    delete auth.email
    delete auth.code
    auth.token = w.token
    localStorage.setItem(sessionKey, w.token)
    update({ pending: false, user: { name: w.name, avatar: w.avatar } })
  })
  s.on('state', (state: State) => {
    if (state.revision <= rev) return
    rev = state.revision
    update({ state, offset: state.now - performance.now() })
  })
  s.on('disconnect', (reason) =>
    update({
      online: false,
      status: reason === 'io server disconnect' ? '连接已被接管' : '断线重连中…',
      state: model.state && { ...model.state, hidden: undefined, visionArea: undefined },
    }),
  )
  s.on('replaced', () => {
    update({ user: undefined, state: undefined })
    notice('此身份已在其他窗口连接')
  })
  s.on('connect_error', (e) => {
    clearTimeout(timeout)
    if ((e as Error & { data?: { mailSent?: boolean } }).data?.mailSent === true) {
      s.disconnect()
      update({ pending: false, status: '请查收验证码，5 分钟内有效', codeUntil: Date.now() + 60000 })
      notice('验证码已发送，请查收邮箱')
      return
    }
    if (e.message === 'SESSION_EXPIRED') {
      localStorage.removeItem(sessionKey)
      update({ pending: false, state: undefined, user: undefined })
      notice('会话已过期或服务已重启，原对局无法恢复')
      connect()
    } else {
      const msg = ['websocket error', 'timeout'].includes(e.message)
        ? managed
          ? '暂时无法连接，请检查网络后重试'
          : '连接失败，请检查服务地址和本地网络访问权限'
        : e.message
      if (input && !signedIn) {
        s.disconnect()
        notice(msg)
      }
      update({ status: msg, pending: false, online: false })
    }
  })
}
setInterval(() => {
  if (conn?.connected) void send({ type: 'sync' })
}, 8000)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    if (conn?.connected) void send({ type: 'sync' })
    else if (conn?.active) conn.connect()
  }
})
if (!hostPage && endpoint) connect()
