import { useState, type FormEvent } from 'react'
import {
  ArrowRight,
  Plus,
  Users,
  Shuffle,
  Clipboard,
  Link,
  Server,
  LogOut,
  Crown,
  Check,
  Mail,
  KeyRound,
  UserRound,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { type Room, type State, validName, weight, levels, seconds } from '../../../packages/protocol'
import { Face, faces, themes } from './art'
import {
  connect,
  logout,
  send,
  notice,
  endpoint,
  connectionInput,
  useNetwork,
  invite,
  managed,
  native,
  roomCode,
} from './network'
import type { Look } from './Board'

export function Avatars({
  frame,
  avatar,
  choose,
}: {
  frame: number
  avatar: number
  choose: (i: number) => void
}) {
  return (
    <div className="avatars">
      {faces.map((name, i) => (
        <button
          key={name}
          aria-label={name}
          type="button"
          aria-pressed={i === avatar}
          onClick={() => choose(i)}
        >
          <Face i={i} frame={frame} />
        </button>
      ))}
    </div>
  )
}
export function Account({ frame, settings }: { frame: number; settings: () => void }) {
  const [reg, setReg] = useState(false),
    [avatar, setAvatar] = useState(0),
    [name, setName] = useState(''),
    [email, setEmail] = useState('')
  const { pending, status, codeUntil } = useNetwork()
  const cooldown = Math.max(0, Math.ceil((codeUntil - Date.now()) / 1000))
  const verify = endpoint.startsWith('https:')
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (reg && !validName(name)) return notice('ID 仅支持中英文和数字，最多 12 位')
    const data = new FormData(e.currentTarget)
    connect({
      mode: reg ? 'register' : 'login',
      email,
      password: data.get('password'),
      code: data.get('code'),
      name,
      avatar,
    })
  }
  return (
    <form className="card account stack" onSubmit={submit}>
      <div className="tabs">
        {['登录', '注册'].map((s, i) => (
          <button type="button" key={s} aria-pressed={reg === !!i} onClick={() => setReg(!!i)}>
            {s}
          </button>
        ))}
      </div>
      {invite && <strong>好友邀请 · 房间 {invite}</strong>}
      <label className="input">
        <Mail />
        <input
          type="email"
          name="email"
          placeholder="邮箱地址"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label className="input">
        <KeyRound />
        <input
          required
          type="password"
          name="password"
          placeholder={reg ? '自设密码，15～128 位' : '密码'}
          autoComplete={reg ? 'new-password' : 'current-password'}
        />
      </label>
      {reg && (
        <>
          <label className="input">
            <UserRound />
            <input required placeholder="游戏 ID" value={name} onChange={(e) => setName(e.target.value)} />
            <small>{weight(name)}/12</small>
          </label>
          <small>中英文和数字，中文占 2 位，全服唯一</small>
          {verify && (
            <div className="row">
              <input
                name="code"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="6 位验证码"
              />
              <button
                type="button"
                disabled={pending || cooldown > 0}
                onClick={(e) => {
                  const field = e.currentTarget.form?.elements.namedItem('email') as HTMLInputElement
                  if (field.reportValidity()) connect({ mode: 'code', email })
                }}
              >
                {cooldown ? cooldown + ' 秒后重发' : '发送验证码'}
              </button>
            </div>
          )}
          <Avatars frame={frame} avatar={avatar} choose={setAvatar} />
        </>
      )}
      {!verify && endpoint && <small>局域网明文连接，仅使用测试邮箱和专用密码</small>}
      {endpoint ? (
        <button className="primary" disabled={pending}>
          {pending ? '连接中…' : reg ? '注册并进入' : '进入大厅'}
          <ArrowRight />
        </button>
      ) : (
        <button type="button" className="primary" onClick={settings}>
          先设置联机服务 <Server />
        </button>
      )}
      {managed ? (
        <small aria-live="polite">
          {status === '请登录'
            ? reg
              ? '邮箱验证通过后即可进入大厅'
              : '使用邮箱登录，与好友在线对战'
            : status}
        </small>
      ) : (
        endpoint && (
          <button type="button" className="flat" onClick={settings}>
            <Server size={16} />
            {status === '请登录' ? endpoint : status}
          </button>
        )
      )}
    </form>
  )
}
function MatchSize({ min, value, change }: { min: number; value: number; change: (n: number) => void }) {
  return (
    <label className="row">
      匹配总人数
      <select aria-label="匹配总人数" value={value} onChange={(e) => change(Number(e.target.value))}>
        <option value={0}>不限 · 2～8 人</option>
        {[2, 3, 4, 5, 6, 7, 8]
          .filter((n) => n >= min)
          .map((n) => (
            <option key={n} value={n}>
              {n} 人局
            </option>
          ))}
      </select>
    </label>
  )
}
export function Home({ state, frame, left }: { state: State; frame: number; left: number }) {
  const { user } = useNetwork()
  const [code, setCode] = useState(invite),
    [capacity, setCap] = useState(4),
    [creating, setCreating] = useState(false),
    [matching, setMatching] = useState(false),
    [level, setLevel] = useState(1),
    [target, setTarget] = useState(0)
  const [avatar, setAvatar] = useState(user!.avatar),
    [choosing, setChoosing] = useState(false)
  const q = state.queue
  if (q)
    return (
      <section className="card stack">
        <h2>
          <Shuffle /> 随机匹配中
        </h2>
        <strong className="code">
          {q.size} / {q.target || 8}
        </strong>
        <b>
          {levels[q.level]} · {q.target ? q.target + ' 人局' : '人数不限'} · 已组队 {q.party} 人
        </b>
        <p>{q.until ? '还剩 ' + left + ' 秒招募队友' : '等待其他玩家加入…'}</p>
        <button onClick={() => send({ type: 'cancel' })}>取消匹配</button>
      </section>
    )
  return (
    <section className="card stack home">
      <div className="row">
        <button className="flat profile" title="更换头像" onClick={() => setChoosing(!choosing)}>
          <Face i={avatar} frame={frame} />
          {user!.name}
        </button>
        <button className="flat" aria-label="退出登录" onClick={logout}>
          <LogOut />
        </button>
      </div>
      {choosing && (
        <Avatars
          frame={frame}
          avatar={avatar}
          choose={async (i) => {
            if (await send({ type: 'avatar', avatar: i })) {
              setAvatar(i)
              user!.avatar = i
              setChoosing(false)
            }
          }}
        />
      )}
      <div className="tabs levels">
        {levels.map((s, i) => (
          <button key={s} aria-label={s} aria-pressed={level === i} onClick={() => setLevel(i)}>
            {s}
            <small>{seconds[i]} 秒</small>
          </button>
        ))}
      </div>
      {matching ? (
        <>
          <MatchSize min={2} value={target} change={setTarget} />
          <button className="primary" onClick={() => send({ type: 'queue', level, target })}>
            开始匹配
          </button>
          <button onClick={() => setMatching(false)}>返回</button>
        </>
      ) : creating ? (
        <>
          <h3>房间人数上限</h3>
          <div className="caps">
            {[2, 3, 4, 5, 6, 7, 8].map((n) => (
              <button key={n} onClick={() => setCap(n)} aria-pressed={capacity === n}>
                {n}
              </button>
            ))}
          </div>
          <button className="primary" onClick={() => send({ type: 'create', capacity, level })}>
            确认创建
          </button>
          <button onClick={() => setCreating(false)}>返回</button>
        </>
      ) : (
        <>
          <button className="primary big" onClick={() => setCreating(true)}>
            <Plus />
            创建房间
            <ArrowRight />
          </button>
          <form
            className="row join"
            onSubmit={(e) => {
              e.preventDefault()
              if (code.length === 6) void send({ type: 'join', code })
              else notice('请输入六位房间码')
            }}
          >
            <input
              inputMode="numeric"
              placeholder="输入房间码"
              value={code}
              onChange={(e) => setCode(roomCode(e.target.value))}
              onPaste={(e) => {
                const raw = e.clipboardData.getData('text').trim()
                if (/^\d+$/.test(raw)) return
                e.preventDefault()
                const parsed = roomCode(raw)
                if (parsed) setCode(parsed)
                else notice('请粘贴本游戏的邀请链接或六位房间码')
              }}
            />
            <button>
              <Users />
              加入
            </button>
          </form>
          <button className="secondary big" onClick={() => setMatching(true)}>
            <Shuffle />
            随机匹配
            <ArrowRight />
          </button>
        </>
      )}
    </section>
  )
}
export function Settings({ look, change }: { look: Look; change: (p: Partial<Look>) => void }) {
  const [url, setUrl] = useState(endpoint)
  const [testing, setTesting] = useState(false)
  async function probe() {
    setTesting(true)
    try {
      const dest = connectionInput(url).origin
      const reply = await fetch(dest + '/health', {
        signal: AbortSignal.timeout(5000),
        credentials: 'omit',
        redirect: 'error',
      })
      notice(
        reply.ok && (await reply.text()) === 'boom-v1' ? '联机服务正常，可以连接' : '地址不属于本游戏服务',
      )
    } catch {
      notice(managed ? '暂时无法连接，请检查网络后重试' : '请检查房主地址、同一 Wi-Fi 和本地网络访问权限')
    } finally {
      setTesting(false)
    }
  }
  function save() {
    try {
      const { origin, room } = connectionInput(url)
      localStorage.setItem('endpoint', origin)
      if (room) sessionStorage.setItem('join:' + origin, room)
      else sessionStorage.removeItem('join:' + origin)
      location.reload()
    } catch (e) {
      notice(e instanceof Error ? e.message : '地址错误')
    }
  }
  return (
    <div className="stack">
      <h2>连接与外观</h2>
      {managed || !native ? (
        <div className="row">
          <b>{managed ? '在线服务' : '当前服务'}</b>
          <button className="flat" disabled={testing} onClick={probe}>
            {testing ? '检测中…' : '检测连接'}
          </button>
        </div>
      ) : (
        <>
          <div className="row">
            <label>联机服务地址</label>
            <button className="flat" disabled={testing} onClick={probe}>
              {testing ? '检测中…' : '检测连接'}
            </button>
          </div>
          <div className="row">
            <input placeholder="协议、主机和端口" value={url} onChange={(e) => setUrl(e.target.value)} />
            <button onClick={save}>连接</button>
          </div>
          <small>粘贴房主的邀请链接，或填写局域网 IP（默认端口 3210）。仅连接可信服务。</small>
        </>
      )}
      <div className="tabs">
        {themes.map((s, i) => (
          <button
            key={s}
            aria-pressed={look.theme === i}
            onClick={() => change({ theme: i, board: i, mine: i, flag: i, frame: i, tone: i })}
          >
            {s}
          </button>
        ))}
      </div>
      {(['board', 'mine', 'flag', 'frame', 'tone'] as const).map((k, j) => (
        <label className="row" key={k}>
          {['棋盘', '地雷', '旗帜', '头像框', '音色'][j]}
          <select value={look[k]} onChange={(e) => change({ [k]: Number(e.target.value) })}>
            {themes.map((s, i) => (
              <option key={s} value={i}>
                {s}
              </option>
            ))}
          </select>
        </label>
      ))}
      <div className="tabs">
        {(['sound', 'buzz', 'motion'] as const).map((k, i) => (
          <button key={k} aria-pressed={look[k]} onClick={() => change({ [k]: !look[k] })}>
            {['音效', '振动', '动效'][i]} {look[k] ? '开' : '关'}
          </button>
        ))}
      </div>
    </div>
  )
}
export async function copy(text: string) {
  try {
    if (navigator.clipboard) await navigator.clipboard.writeText(text)
    else {
      const input = document.createElement('textarea')
      input.value = text
      document.body.append(input)
      input.select()
      const done = document.execCommand('copy')
      input.remove()
      if (!done) throw Error()
    }
    notice('已复制')
  } catch {
    notice('请长按或选中文字复制')
  }
}
export function Waiting({ room: r, id, frame }: { room: Room; id: string; frame: number }) {
  const [size, setSize] = useState(0)
  const target = size > 0 && size < r.players.length ? 0 : size
  const me = r.players.find((p) => p.id === id)!,
    host = r.host === id,
    inviteUrl = endpoint + '/?room=' + r.code
  const loop = /^(localhost$|127\.|10\.0\.2\.2$)/.test(new URL(endpoint).hostname)
  return (
    <div className="waiting">
      <section className="card stack">
        <h2>
          <Users /> 好友房 · {r.players.length}/{r.capacity} · {levels[r.level]}
        </h2>
        {r.players.map((p) => (
          <div className="row person" key={p.id}>
            <Face i={p.avatar} frame={frame} />
            <b>
              {p.name}
              {p.id === id ? ' (我)' : ''}
            </b>
            {p.id === r.host && <Crown size={18} />}
            <span>{!p.online ? '离线' : p.ready ? '✓ 已准备' : '等待中'}</span>
          </div>
        ))}
        <div className="row">
          <button className="secondary" onClick={() => send({ type: 'ready', on: !me.ready })}>
            <Check />
            {me.ready ? '取消准备' : '准备'}
          </button>
          {host && (
            <button
              className="primary"
              disabled={r.players.length < 2 || !r.players.every((p) => p.online && p.ready)}
              onClick={() => send({ type: 'start' })}
            >
              开始对局
            </button>
          )}
        </div>
        <small>
          {seconds[r.level]} 秒起 ·{' '}
          {host ? '全员准备后，可直接开局或组队匹配' : '全员准备后等待房主开始或组队匹配'}
        </small>
        {host && (
          <>
            <MatchSize min={r.players.length} value={target} change={setSize} />
            <button
              disabled={!r.players.every((p) => p.ready && p.online)}
              onClick={() => send({ type: 'queue', target })}
            >
              <Shuffle />
              组队匹配
            </button>
          </>
        )}
      </section>
      <section className="card stack invite">
        <h2>邀请好友</h2>
        <small>房间码</small>
        <strong className="code">{r.code}</strong>
        <button onClick={() => copy(r.code)}>
          <Clipboard />
          复制房间码
        </button>
        {loop ? (
          <p>当前地址仅本机可用。使用启动脚本显示的局域网地址打开大厅后，可生成好友二维码。</p>
        ) : (
          <>
            <QRCodeSVG size={150} value={inviteUrl} marginSize={2} />
            <small>{inviteUrl}</small>
            <button onClick={() => copy(inviteUrl)}>
              <Link />
              复制邀请链接
            </button>
          </>
        )}
      </section>
    </div>
  )
}
