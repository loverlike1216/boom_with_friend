import { preflight } from './preflight.mjs'
const origin = process.argv[2]
if (
  !origin ||
  !/^https:\/\/[a-z0-9.-]+(:\d+)?$/.test(origin) ||
  new URL(origin).origin !== origin ||
  /(^|\.)(localhost|test|invalid|example|example\.(org|com|net))$/.test(new URL(origin).hostname) ||
  !new URL(origin).hostname.includes('.') ||
  /^\d+\.\d+\.\d+\.\d+$/.test(new URL(origin).hostname)
) {
  throw Error('请使用正式 HTTPS 域名，不含末尾斜杠、凭据、IP 或示例域名')
}
await preflight(origin)
