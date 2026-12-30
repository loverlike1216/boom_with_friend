import { createRoot } from 'react-dom/client'
import { useState, useEffect, useRef } from 'react'
import {
  Bomb,
  BookOpen,
  SlidersHorizontal,
  DoorOpen,
  X,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  Eye,
  Clock3,
  Heart,
} from 'lucide-react'
import { Face } from './art'
import { Hero } from './Hero'
import { Board, type Look } from './Board'
import { Settings, Waiting, Account, Home } from './MainPanels'
import { LanHost } from './LanHost'
import './lan.css'
import { useNetwork, send, connect, notice, hostPage, secondSeat } from './network'
import { levels, next, type Room, type State } from '../../../packages/protocol'
import './style.css'
import './board.css'
let audio: AudioContext | undefined
document.addEventListener('pointerdown', () => {
  try {
    audio ??= new AudioContext()
    void audio.resume()
  } catch {}
})
function beep(look: Look, low = false) {
  if (look.buzz && low) navigator.vibrate?.(80)
  if (!audio || !look.sound || audio.state !== 'running') return
  const osc = audio.createOscillator(),
    amp = audio.createGain()
  osc.type = look.tone === 1 ? 'sine' : look.tone === 2 ? 'square' : 'triangle'
  osc.frequency.value = low ? 180 : [720, 880, 500][look.tone]
  amp.gain.setValueAtTime(0.045, audio.currentTime)
  amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.22)
  osc.connect(amp)
  amp.connect(audio.destination)
  osc.start()
  osc.stop(audio.currentTime + 0.24)
}
function Ending({ r, frame }: { r: Room; frame: number }) {
  const sorted = r.players.slice().sort((a, b) => a.rank - b.rank)
  return (
    <section className="card results stack">
      <h2>
        <Trophy />
        {sorted[0].name} 获胜
      </h2>
      <div className="score">
        <b>名次</b>
        <b>玩家</b>
        <b>生命</b>
        <b>安全</b>
        <b>踩雷</b>
        <b>超时</b>
      </div>
      {sorted.map((p) => (
        <div className="score" key={p.id}>
          <strong>{p.rank}</strong>
          <span>
            <Face i={p.avatar} frame={frame} />
            {p.name}
          </span>
          <b>{p.lives}</b>
          <b>{p.safe}</b>
          <b>{p.hits}</b>
          <b>{p.timeouts}</b>
        </div>
      ))}
      <button className="primary" onClick={() => send({ type: 'again' })}>
        再来一局
      </button>
      <button onClick={() => send({ type: 'leave' })}>返回大厅</button>
    </section>
  )
}
const websiteIcp = document.querySelector<HTMLMetaElement>('meta[name="website-icp"]')?.content
function Battle({
  s,
  r,
  look,
  left,
  online,
}: {
  s: State
  r: Room
  look: Look
  left: number
  online: boolean
}) {
  const g = r.game!,
    players = r.players,
    who = players[g.current],
    me = players.find((p) => p.id === s.id)!,
    mine = who.id === s.id
  const alive = me.lives > 0,
    see = !!s.hidden
  const previous = useRef(g.turnId)
  useEffect(() => {
    if (left <= 5 && left > 0 && mine && g.phase === 'play') beep(look, true)
  }, [left, mine])
  useEffect(() => {
    if (previous.current !== g.turnId) {
      beep(look, !!g.events.find((e, i) => i < 2 && /踩雷|超时/.test(e)))
      previous.current = g.turnId
    }
  }, [g.turnId])
  const [expanded, expand] = useState(false)
  const seats = (
    <>
      <h3>行动顺序</h3>
      <small>
        {levels[r.level]} · 当前每回合 {g.duration / 1000} 秒
      </small>
      {players.map((p, i) => (
        <div
          className={'person seat ' + (i === g.current ? 'active ' : '') + (p.lives ? '' : 'out')}
          key={p.id}
        >
          <Face i={p.avatar} frame={look.frame} />
          <div>
            <b>
              {p.name}
              {p.id === me.id ? ' · 我' : ''}
            </b>
            <div className="life">
              {p.lives
                ? Array.from({ length: 3 }, (_, j) => (
                    <Heart key={j} size={16} fill={j < p.lives ? 'currentColor' : 'none'} />
                  ))
                : '第 ' + p.rank + ' 名 · 淘汰'}
              {!p.online ? ' 离线' : ''}
            </div>
          </div>
        </div>
      ))}
    </>
  )
  const events = (
    <>
      <h3>对局动态</h3>
      <ol>
        {g.events.map((e, i) => (
          <li key={i}>{e}</li>
        ))}
      </ol>
    </>
  )
  return (
    <div className="battle">
      <aside className="card seats">{seats}</aside>
      <section className="center">
        <div className={'turn ' + (mine ? 'my ' : '') + (left <= 5 ? 'urgent' : '')}>
          <Face i={who.avatar} frame={look.frame} />
          <div>
            <b>{g.phase === 'countdown' ? '即将开局' : mine ? '轮到你了' : who.name + ' 行动'}</b>
            <small>下一位 · {players[next(players, g.current)].name}</small>
          </div>
          <span className="compactLife" aria-label="我的生命">
            ♥ {me.lives}
          </span>
          <strong>
            {left <= 5 ? <small>最后</small> : <Clock3 />}
            {left}s
          </strong>
        </div>
        <button title="查看生命和对局动态" className="event flat" onClick={() => expand(true)}>
          {!alive ? '已淘汰 · ' : ''}
          {g.events[0]}　›
        </button>
        {!alive && (
          <div className="tabs spectator">
            <button aria-pressed={!see} onClick={() => send({ type: 'vision', on: false })}>
              普通观战
            </button>
            <button aria-pressed={see} onClick={() => send({ type: 'vision', on: true })}>
              <Eye />
              透视
            </button>
          </div>
        )}
        <Board key={g.matchId} {...{ id: s.id, g, look, hidden: s.visionArea, alive, mine, online }} />
      </section>
      <aside className="card history">{events}</aside>
      {expanded && (
        <div className="overlay">
          <div className="card modal">
            <button className="close" aria-label="关闭" onClick={() => expand(false)}>
              <X />
            </button>
            {seats}
            {events}
          </div>
        </div>
      )}
    </div>
  )
}
function Guide() {
  return (
    <article>
      <h2>玩法手册</h2>
      <h3>最后存活者获胜</h3>
      <p>
        2～8 人，每人三条命。准备后由房主开始，不限人数匹配满两人再招募 8 秒，满八人立即开始。随机排座，倒计时
        3 秒后行动。
      </p>
      <h3>四档共用同一地图规则</h3>
      <p>
        入门 60 秒、简单 30 秒、进阶 20 秒、困难 12 秒。每淘汰一人，从下一回合起减去初始时间的
        10%，最多减半。指定人数等满即开，同档不限人数可补位。好友房全员准备后可由房主选择组队匹配，队伍不会被拆分。
      </p>
      <p>
        安全开格后立即换人，踩雷或超时扣 1
        命并立即换人。没有跳过按钮，超时不会代点。第一颗实际打开的格子与八邻域安全。数字表示周围八格的雷数，包含已爆雷。零区自动展开。
      </p>
      <h3>地图一直延伸</h3>
      <p>
        用箭头浏览相邻区域，点中间的坐标回到最近落点。整局只有一次首击保护。手指或鼠标拖动，双指捏合或滚轮缩放。亮黄色覆盖上次开出的整片区域，粉红描边标出落点。
      </p>
      <h3>旗子只有你可见</h3>
      <p>
        鼠标左键或轻触开格，右键或长按标旗，方向键移动、Enter 开格、F
        插拔。手机也可切换模式。存活时随时可标记，开自己的旗格须先拔旗。他人可以开该格。
      </p>
      <h3>掉线和观战</h3>
      <p>
        离线仍计时，主动放弃按出局计。淘汰后可切换透视，紫色虚线为未爆雷，红底为已爆雷。请勿通过聊天泄题。最后存活者第一，其余依出局逆序排名。
      </p>
    </article>
  )
}
function App() {
  const [look, setLook] = useState<Look>(
    () =>
      JSON.parse(localStorage.getItem('look') || 'null') || {
        theme: 0,
        frame: 0,
        board: 0,
        mine: 0,
        flag: 0,
        tone: 0,
        sound: true,
        buzz: false,
        motion: true,
      },
  )
  const { user, state: s, online, status, toast, offset } = useNetwork()
  const [modal, setModal] = useState(''),
    [, refresh] = useState(0)
  const r = s?.room,
    g = r?.game,
    fighting = g && g.phase !== 'end'
  useEffect(() => {
    const t = setInterval(() => refresh((v) => v + 1), 200)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (!r && modal === 'exit') setModal('')
  }, [r])
  function change(p: Partial<Look>) {
    const next = { ...look, ...p }
    setLook(next)
    localStorage.setItem('look', JSON.stringify(next))
    if (p.tone !== undefined || p.sound) beep(next)
  }
  const left = Math.max(
    0,
    Math.ceil(((g?.deadline || s?.queue?.until || 0) - performance.now() - offset) / 1000),
  )
  const settings = () => setModal('settings')
  return (
    <main className={'t' + look.theme + (look.motion ? ' motion' : '') + (fighting ? ' playing' : '')}>
      <header>
        <div className="brand">
          <Bomb /> <span>BOOM WITH FRIEND</span>{secondSeat && <b>玩家二</b>}
        </div>
        <nav>
          {online && (
            <span className="signal">
              <Wifi size={17} />
              在线
            </span>
          )}
          <button aria-label="玩法" onClick={() => setModal('help')}>
            <BookOpen />
          </button>
          <button aria-label="声音" onClick={() => change({ sound: !look.sound })}>
            {look.sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button aria-label="连接与外观" onClick={settings}>
            <SlidersHorizontal />
          </button>
          {r && !s?.queue && (
            <button
              aria-label="离开"
              onClick={() => {
                if (fighting) setModal('exit')
                else void send({ type: 'leave' })
              }}
            >
              <DoorOpen />
            </button>
          )}
        </nav>
      </header>
      {s && !online && (
        <button className="retry" onClick={() => connect()}>
          {status} · 重试
        </button>
      )}
      <div className="content">
        {!s || !user || !r || s.queue ? (
          <div className="landing">
            <Hero theme={look.theme} />
            {s && user ? (
              <Home state={s} frame={look.frame} left={left} />
            ) : (
              <Account frame={look.frame} settings={settings} />
            )}
          </div>
        ) : !g ? (
          <Waiting room={r} id={s.id} frame={look.frame} />
        ) : g.phase === 'end' ? (
          <Ending r={r} frame={look.frame} />
        ) : (
          <Battle {...{ s, r, left, online, look }} />
        )}
      </div>
      {!fighting && (
        <footer>
          BOOM WITH FRIEND　·　v1
          {websiteIcp && (
            <a
              href="https://beian.miit.gov.cn/"
              rel="noopener noreferrer"
              target="_blank"
              style={{ color: 'inherit', marginLeft: 12, whiteSpace: 'nowrap', letterSpacing: 0 }}
            >
              {websiteIcp}
            </a>
          )}
        </footer>
      )}
      {modal && (
        <div
          className="overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal('')
          }}
        >
          <div className="card modal" role="dialog" aria-modal="true">
            <button aria-label="关闭" className="close" onClick={() => setModal('')}>
              <X />
            </button>
            {modal === 'settings' ? (
              <Settings look={look} change={change} />
            ) : modal === 'help' ? (
              <Guide />
            ) : (
              <div className="stack">
                <h2>确认离开对局？</h2>
                <p>仍存活时退出会直接淘汰并确定名次，无法重新加入本局。</p>
                <button
                  className="primary"
                  onClick={() => {
                    setModal('')
                    void send({ type: 'leave' })
                  }}
                >
                  确认退出
                </button>
                <button onClick={() => setModal('')}>继续游戏</button>
              </div>
            )}
          </div>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(hostPage ? <LanHost /> : <App />)
