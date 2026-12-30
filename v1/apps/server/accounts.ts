import { DatabaseSync } from 'node:sqlite'
import { randomBytes, randomUUID, randomInt, scrypt, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import validator from 'validator'
import nodemailer from 'nodemailer'
import { validName, validAvatar } from '../../packages/protocol/index.ts'

import { mailBudget } from './budget.ts'
import { publicMode, mail, mailConfigured } from './public.ts'
const path = process.env.DB_FILE || 'data/players.sqlite'
mkdirSync(dirname(path), { recursive: true })
const db = new DatabaseSync(path)
db.exec(
  'CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT UNIQUE COLLATE NOCASE NOT NULL,avatar INTEGER NOT NULL,salt BLOB NOT NULL,hash BLOB NOT NULL,verified INTEGER NOT NULL)',
)
type Account = {
  id: string
  email: string
  name: string
  avatar: number
  salt: Uint8Array
  hash: Uint8Array
  verified: number
}
export const setAvatar = (id: string, a: number) =>
  db.prepare('UPDATE players SET avatar=? WHERE id=?').run(a, id)
const codes = new Map<string, { value: string; until: number; tries: number }>()
const reserveMail = mailBudget(db, process.env.MAIL_DAY_LIMIT, process.env.MAIL_MONTH_LIMIT)
let running = 0
function derive(password: string, salt: Uint8Array) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  )
}
export function localIP(ip: string) {
  return (
    ip === '::1' || /^(?:127\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.|192\.168\.)/.test(ip.replace(/^::ffff:/, ''))
  )
}
export async function authenticate(input: Record<string, unknown>) {
  const { mode, name, password, avatar, code } = input
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : ''
  if (!validator.isEmail(email, { allow_utf8_local_part: true })) return '请输入有效的邮箱地址'
  if (mode === 'code' && publicMode) {
    if (!mailConfigured) return '服务尚未配置验证邮件'
    const now = Date.now()
    for (const [id, c] of codes) if (c.until <= now) codes.delete(id)
    if ((codes.get(email)?.until ?? 0) > now + 240000) return '请在一分钟后重试'
    if (codes.size >= 500) return '验证服务繁忙'
    if (!reserveMail(now)) return '注册邮件已达限额，请稍后再试。已有账号可直接登录'
    const transport = nodemailer.createTransport({
      host: mail.host,
      port: mail.port,
      secure: mail.port !== 587,
      connectionTimeout: 6000,
      greetingTimeout: 6000,
      socketTimeout: 10000,
      requireTLS: true,
      auth: { user: mail.user!, pass: mail.pass! },
    })
    const value = String(randomInt(100000, 1000000))
    codes.set(email, { value, until: now + 300000, tries: 0 })
    try {
      await transport.sendMail({
        from: mail.from,
        to: email,
        subject: '爆弹小队 · 注册验证',
        text: '你的验证码为 ' + value + '，五分钟内有效。请勿转发。',
      })
    } catch {
      codes.delete(email)
      return '邮件发送失败，请稍后重试'
    }
    return '验证码已发送，请查收邮箱'
  }
  if (mode !== 'login' && mode !== 'register') return '请先登录'
  if (typeof password !== 'string' || [...password].length < 15 || [...password].length > 128)
    return '请自设 15～128 位密码，可用长句'
  if (mode === 'register' && (!validName(name) || typeof avatar !== 'number' || !validAvatar(avatar)))
    return '游戏 ID 仅中英文和数字，中文算两位，最多 12 位'
  if (running >= 4) return '登录服务繁忙，请稍后重试'
  running++
  try {
    if (mode === 'register') {
      if (publicMode) {
        const c = codes.get(email)
        if (!c || c.until <= Date.now() || ++c.tries > 5 || c.value !== code) return '验证码错误或失效'
        codes.delete(email)
      }
      const salt = randomBytes(16),
        hash = await derive(password, salt),
        id = randomUUID()
      const result = db
        .prepare('INSERT OR IGNORE INTO players VALUES (?,?,?,?,?,?,?)')
        .run(id, email, name as string, avatar as number, salt, hash, Number(publicMode))
      if (!result.changes) return '邮箱或游戏 ID 已被使用'
      return { id, name: name as string, avatar: avatar as number }
    }
    const row = db.prepare('SELECT * FROM players WHERE email=?').get(email) as Account | undefined
    const key = await derive(password, row?.salt ?? randomBytes(16))
    if (!row || !timingSafeEqual(key, row.hash)) return '邮箱或密码错误'
    if (publicMode && !row.verified) return '局域网测试账号不能用于公网，请在正式服务注册'
    return { id: row.id, name: row.name, avatar: row.avatar }
  } finally {
    running--
  }
}
