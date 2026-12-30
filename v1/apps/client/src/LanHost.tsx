import { useState, useEffect } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Bomb, Copy, Laptop, Users, Wifi, WifiOff, ArrowUpRight } from 'lucide-react'
import { Hero } from './Hero'
import { copy } from './MainPanels'
import { endpoint, useNetwork } from './network'

export function LanHost() {
  const solo = /^(127\.|localhost$)/.test(location.hostname)
  const { toast } = useNetwork()
  const [live, setLive] = useState<boolean | undefined>()
  useEffect(() => {
    let closed = false
    const check = async () => {
      let ok = false
      try {
        const r = await fetch('/ready', { cache: 'no-store', signal: AbortSignal.timeout(3000) })
        const result = await r.json()
        ok = r.ok && result.game === 'boom-v1' && result.verification === false
      } catch {}
      if (!closed) setLive(ok)
    }
    void check()
    const tick = setInterval(check, 5000)
    return () => {
      closed = true
      clearInterval(tick)
    }
  }, [])
  return (
    <main className="t0 lan-host">
      <header>
        <div className="brand">
          <Bomb />
          <span>BOOM WITH FRIEND</span>
        </div>
        <div className={'lan-status' + (live ? '' : ' warn')} role="status">
          {live ? <Wifi size={18} /> : <WifiOff size={18} />}
          {live
            ? solo
              ? '同机服务已就绪'
              : '局域网服务已就绪'
            : live === false
              ? '连接中断，请重启服务'
              : '正在检测连接'}
        </div>
      </header>
      <div className="content">
        <div className="landing">
          <Hero theme={0} />
          <section className="card stack lan-card">
            <h2>{solo ? '一台电脑，两位玩家' : '一起开一局'}</h2>
            {solo ? (
              <p>用两个邮箱分别注册。玩家一创建房间，玩家二输入六位房间码加入。</p>
            ) : (
              <>
                <div className="lan-qr">
                  <QRCodeSVG
                    value={endpoint + '/'}
                    size={138}
                    marginSize={4}
                    level="M"
                    title="局域网大厅二维码"
                  />
                  <div>
                    <b>手机扫码加入</b>
                    <p>连接同一 Wi-Fi，用浏览器打开。开房后还可以分享房间专属二维码。</p>
                  </div>
                </div>
                <div className="lan-url">
                  <span>{endpoint}</span>
                  <button className="flat" aria-label="复制局域网地址" onClick={() => copy(endpoint)}>
                    <Copy size={20} />
                  </button>
                </div>
              </>
            )}
            <a
              href="/"
              target="_blank"
              rel="noopener"
              aria-disabled={!live}
              onClick={(e) => {
                if (!live) e.preventDefault()
              }}
            >
              <Laptop /> {solo ? '打开玩家一' : '进入游戏大厅'} <ArrowUpRight />
            </a>
            <a
              href="/?seat=2"
              target="_blank"
              rel="noopener"
              aria-disabled={!live}
              onClick={(e) => {
                if (!live) e.preventDefault()
              }}
            >
              <Users /> {solo ? '打开玩家二' : '同机试玩 · 打开玩家二'} <ArrowUpRight />
            </a>
            <small>
              {solo
                ? '想邀请手机好友？连上可信 Wi-Fi，运行「启动局域网」。'
                : '同机试玩请用两个不同账号。安装版可直接粘贴上方地址或房间邀请链接。'}
            </small>
            <small className="lan-tip">请保留服务窗口。局域网免收验证码，仅使用测试邮箱和专用密码。</small>
          </section>
        </div>
      </div>
      <footer>BOOM WITH FRIEND　·　v1　/　局域网审核版</footer>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </main>
  )
}
