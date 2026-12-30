import { isIP } from 'node:net'
import { readFileSync } from 'node:fs'
import validator from 'validator'

export const origin = process.env.PUBLIC_ORIGIN || ''
export const publicMode = !!origin
const trustProxy = process.env.TRUST_PROXY === '1'
if (origin && (new URL(origin).origin !== origin || !origin.startsWith('https://')))
  throw Error('PUBLIC_ORIGIN 必须是规范的 HTTPS 源，不带路径、查询或凭证')
if (!origin && (trustProxy || process.env.REQUIRE_PUBLIC === '1'))
  throw Error('公网服务缺少 PUBLIC_ORIGIN，已阻止退回局域网模式')

export function clientAddress(peer: string, forwarded?: string | string[]) {
  // Only enable on an isolated backend behind one proxy which overwrites this field.
  if (!trustProxy) return peer
  const address = typeof forwarded === 'string' ? forwarded.trim() : ''
  return isIP(address) ? address : ''
}
function secret(name: string) {
  const file = process.env[name + '_FILE']
  return file ? readFileSync(file, 'utf8').trimEnd() : process.env[name]
}
export const mail = {
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 465),
  from: process.env.SMTP_FROM || '',
  user: publicMode ? secret('SMTP_USER') : undefined,
  pass: publicMode ? secret('SMTP_PASS') : undefined,
}
export const mailConfigured = !!(
  mail.host &&
  mail.user &&
  mail.pass &&
  validator.isEmail(mail.from) &&
  Number.isInteger(mail.port) &&
  mail.port > 0 &&
  mail.port <= 65535
)
if (
  process.env.REQUIRE_PUBLIC === '1' &&
  (!mailConfigured || !process.env.DB_FILE || process.env.DB_FILE === ':memory:')
)
  throw Error('公网配置缺少发信参数或持久化数据库路径')
