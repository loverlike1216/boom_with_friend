// Standalone local host. Private IPv4 only. No system or firewall modifications.
const { networkInterfaces } = require('node:os')
const { execFile } = require('node:child_process')
const { createInterface } = require('node:readline/promises')
const { join } = require('node:path')
const { isIPv4 } = require('node:net')

function candidates(interfaces) {
  const seen = new Set()
  const result = []
  for (const [name, items] of Object.entries(interfaces)) {
    for (const { address, internal } of items ?? []) {
      if (
        internal ||
        !isIPv4(address) ||
        !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address) ||
        seen.has(address)
      )
        continue
      seen.add(address)
      result.push({ name, address })
    }
  }
  return result.sort(
    (a, b) =>
      Number(/virtual|vpn|vmware|vEthernet/i.test(a.name)) -
      Number(/virtual|vpn|vmware|vEthernet/i.test(b.name)),
  )
}
async function choose(list) {
  if (process.argv.includes('--solo')) return '127.0.0.1'
  if (!list.length) {
    console.log('没有找到可用的内网地址，切换为同机双人。连上可信 Wi-Fi 后可重新启动局域网。')
    return '127.0.0.1'
  }
  if (list.length === 1) return list[0].address
  console.log('请选择和好友同一网络的无线或有线网卡。')
  list.forEach(({ name, address }, i) => console.log(i + 1, name, address))
  const prompt = createInterface({ input: process.stdin, output: process.stdout })
  try {
    for (;;) {
      const n = Number(await prompt.question('输入网卡序号后按回车，输入 0 仅本机试玩 > '))
      if (n === 0) return '127.0.0.1'
      if (Number.isInteger(n) && list[n - 1]) return list[n - 1].address
    }
  } finally {
    prompt.close()
  }
}
async function main() {
  process.chdir(__dirname)
  console.log('\n  BOOM WITH FRIEND   /   爆弹小队   ·   v1\n')
  if (process.env.PUBLIC_ORIGIN || process.env.REQUIRE_PUBLIC === '1' || process.env.TRUST_PROXY === '1') {
    console.error('检测到公网服务环境，已停止。请在普通的 Windows 桌面环境启动局域网版。')
    process.exitCode = 1
    return
  }
  const host = await choose(candidates(networkInterfaces()))
  const port = Number(process.env.BOOM_LAN_PORT || 3210)
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('端口设置无效')
  Object.assign(process.env, {
    HOST: host,
    PORT: String(port),
    WEB_DIR: join(__dirname, 'web'),
    DB_FILE: join(__dirname, 'data', 'players.sqlite'),
    MAIL_DAY_LIMIT: '',
    MAIL_MONTH_LIMIT: '',
  })
  const { http } = require('./server.cjs')
  http.once('error', (err) => {
    console.error(
      err.code === 'EADDRINUSE'
        ? '端口已被占用。请检查是否已打开本游戏的服务窗口，勿重复启动。'
        : '监听失败，请检查网络连接和本机端口。',
    )
    process.exit(1)
  })
  http.once('listening', () => {
    const url = 'http://' + host + ':' + port
    console.log('\n  ' + (host === '127.0.0.1' ? '仅限本机' : '局域网地址') + '   ' + url)
    console.log('  房主页面     ' + url + '/?lan=1')
    console.log('\n  请保留此窗口。按 Ctrl+C 停止服务，所有对局将结束。')
    console.log('  仅在可信局域网内使用。注册免收验证码，请使用专用测试密码。')
    if (!process.argv.includes('--no-open'))
      execFile(
        'rundll32.exe',
        ['url.dll,FileProtocolHandler', url + '/?lan=1'],
        { windowsHide: true },
        (err) => {
          if (err) console.log('请复制上方房主页面地址，用浏览器打开。')
        },
      )
  })
}
module.exports = { candidates }
if (require.main === module)
  main().catch(() => {
    console.error('启动失败。请完整解压到可写目录，保留 server 文件夹，检查系统是否支持 Windows x64。')
    process.exit(1)
  })
