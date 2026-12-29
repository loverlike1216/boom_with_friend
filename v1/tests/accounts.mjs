import { spawn } from 'node:child_process'
import { io } from 'socket.io-client'
import { DatabaseSync } from 'node:sqlite'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
const port = Number(process.env.TEST_PORT || 39155),
  dbPath = '.cache/accounts-' + Date.now() + '.sqlite'
let server
const url = 'http://127.0.0.1:' + port
async function launch(pub = false) {
  server = spawn(process.execPath, ['apps/server/dist/server.cjs'], {
    windowsHide: true,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(port),
      DB_FILE: dbPath,
      PUBLIC_ORIGIN: pub ? 'https://game.example.org' : '',
      SMTP_HOST: '',
      SMTP_FROM: '',
    },
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  await Promise.race([once(server.stdout, 'data'), delay(6000)])
  if (server.exitCode !== null) throw Error('测试服务无法启动')
}
async function stop() {
  if (server && server.exitCode === null) {
    const close = once(server, 'exit')
    server.kill()
    await close
  }
}
function login(auth, expect = 'ok') {
  return new Promise((resolve, reject) => {
    const s = io(url, {
      forceNew: true,
      transports: ['websocket'],
      reconnection: false,
      auth: { version: 3, ...auth },
    })
    const timer = setTimeout(() => {
      s.close()
      reject(Error('连接超时'))
    }, 6000)
    s.once('connect_error', (e) => {
      clearTimeout(timer)
      s.close()
      if (e.message === expect) resolve(null)
      else reject(Error('unexpected ' + e.message))
    })
    s.once('welcome', (data) => {
      clearTimeout(timer)
      if (expect !== 'ok') {
        s.close()
        reject(Error('连接不应被允许'))
      } else resolve({ s, token: data.token })
    })
  })
}
const reg = {
  mode: 'register',
  name: '星云战队99',
  email: 'solo@example.org',
  avatar: 5,
  password: crypto.randomUUID(),
}
try {
  await launch()
  const first = await login(reg),
    previous = first.token
  const kicked = once(first.s, 'replaced')
  const second = await login({ ...reg, mode: 'login' })
  await kicked
  await login({ token: previous }, 'SESSION_EXPIRED')
  second.s.close()
  await stop()
  const db = new DatabaseSync(dbPath, { readOnly: true })
  const row = db.prepare('SELECT * FROM players').get()
  assert.ok(row.salt.length === 16 && row.hash.length === 64 && !Object.values(row).includes(reg.password))
  db.close()
  await launch()
  await login({ token: second.token }, 'SESSION_EXPIRED')
  const back = await login({ ...reg, mode: 'login' })
  back.s.close()
  await stop()
  await launch(true)
  await login({ ...reg, mode: 'login' }, '局域网测试账号不能用于公网，请在正式服务注册')
  await login({ ...reg, email: 'new@example.org' }, '验证码错误或失效')
  await login({ mode: 'code', email: 'new@example.org' }, '服务尚未配置验证邮件')
  console.log(
    'PASS persisted ID, salt and digest only, session takeover, process restart, no public signup without verification',
  )
} finally {
  await stop()
}
