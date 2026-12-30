// Isolated transport stub. Keep code, credentials and email bodies out of output.
import assert from 'node:assert/strict'
import nodemailer from 'nodemailer'
process.env.DB_FILE = ':memory:'
process.env.PUBLIC_ORIGIN = 'https://game.example.org'
process.env.SMTP_HOST = 'mail.invalid'
process.env.SMTP_FROM = 'game@example.org'
process.env.SMTP_PORT = '465'
process.env.MAIL_MONTH_LIMIT = '4'
process.env.MAIL_DAY_LIMIT = '4'
delete process.env.SMTP_USER_FILE
delete process.env.SMTP_PASS_FILE
process.env.SMTP_USER = crypto.randomUUID()
process.env.SMTP_PASS = crypto.randomUUID()
let captured
const original = nodemailer.createTransport
const time = Date.now
let delta = 0
Date.now = () => Date.parse('2026-12-01T01:00:00Z') + delta
nodemailer.createTransport = (config) => {
  assert.ok(config.secure && config.requireTLS)
  return {
    async sendMail({ text, to }) {
      if (to === 'bounce@example.org') throw Error('test delivery failure')
      captured = text.match(/\d{6}/)?.[0]
    },
  }
}
try {
  const { authenticate } = await import('../apps/server/accounts.ts')
  const user = {
    email: 'user@example.org',
    name: '云端Fox',
    password: crypto.randomUUID(),
    avatar: 1,
    mode: 'register',
  }
  const send = () => authenticate({ mode: 'code', email: user.email })
  const enter = (code) => authenticate({ ...user, code })
  const invalid = '验证码错误或失效'
  assert.equal(await send(), '验证码已发送，请查收邮箱')
  assert.ok(captured)
  assert.equal(await send(), '请在一分钟后重试')
  for (let i = 0; i < 5; i++) assert.equal(await enter(''), invalid)
  assert.equal(await enter(captured), invalid)
  delta += 61000
  await send()
  delta += 300001
  assert.equal(await enter(captured), invalid)
  await send()
  assert.ok((await enter(captured)).id)
  assert.equal(await enter(captured), invalid)
  assert.ok((await authenticate({ ...user, mode: 'login' })).id)
  assert.equal(await authenticate({ mode: 'code', email: 'bounce@example.org' }), '邮件发送失败，请稍后重试')
  assert.match(String(await authenticate({ mode: 'code', email: 'next@example.org' })), /注册邮件已达限额/)
  assert.ok((await authenticate({ ...user, mode: 'login' })).id)
  console.log('PASS send budget counts failed submissions, existing login still available')
  console.log(
    'PASS simulated transport, cooldown, attempt cap, expiry, verified login, replay, failure handling',
  )
} finally {
  nodemailer.createTransport = original
  Date.now = time
}
