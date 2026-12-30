// External readiness check. Sends no email, registration, session token or other player data.
import { io } from 'socket.io-client'
import https from 'node:https'
export async function preflight(origin, lookup) {
  const get = (path) =>
    new Promise((resolve, reject) => {
      const req = https.get(origin + path, { signal: AbortSignal.timeout(8000), lookup }, (r) => {
        let data = ''
        r.setEncoding('utf8')
        r.on('data', (s) => {
          data += s
          if (data.length > 65536) req.destroy(Error('响应异常'))
        })
        r.on('end', () => (r.statusCode === 200 ? resolve(data) : reject(Error('入口异常 ' + r.statusCode))))
      })
      req.on('error', reject)
    })
  const ready = JSON.parse(await get('/ready'))
  if (
    ready.origin !== origin ||
    ready.version !== 3 ||
    ready.game !== 'boom-v1' ||
    !ready.verification ||
    !ready.mailConfigured
  )
    throw Error('服务来源、注册模式、邮件配置或协议不符合发包条件')
  if (!(await get('/')).includes('id="root"')) throw Error('网页邀请入口不可用')
  await new Promise((resolve, reject) => {
    const s = io(origin, {
      agent: new https.Agent({ lookup }),
      auth: { version: 3 },
      transports: ['websocket'],
      timeout: 7500,
      reconnection: false,
      extraHeaders: { Origin: 'http://boom.localhost' },
    })
    const fail = () => {
      s.close()
      reject(Error('WSS 未通过客户端来源与登录门禁检查'))
    }
    const timer = setTimeout(fail, 10000)
    s.once('connect', () => {
      clearTimeout(timer)
      fail()
    })
    s.once('connect_error', (e) => {
      clearTimeout(timer)
      // An empty handshake must reach the game's account validator and be rejected there.
      if (e.message === '请输入有效的邮箱地址') {
        s.close()
        resolve()
      } else fail()
    })
  })
  console.log(
    'PASS HTTPS, public origin, account gate, Web entry, WSS. Actual mail delivery still requires a verified test account.',
  )
}
