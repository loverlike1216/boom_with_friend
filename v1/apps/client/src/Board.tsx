import { useEffect, useRef, useState, useMemo, type PointerEvent } from 'react'
import { Flag, MousePointer2, ZoomIn, ZoomOut, Scan } from 'lucide-react'
import { W, H, type Game } from '../../../packages/protocol'
import { send, notice } from './network'
import { Mark } from './art'
import { worldNotes } from './notes'
export type Look = {
  theme: number
  board: number
  mine: number
  flag: number
  frame: number
  tone: number
  motion: boolean
  sound: boolean
  buzz: boolean
}
type Props = { id: string; g: Game; look: Look; hidden?: string[]; alive: boolean; mine: boolean; online: boolean }
type Point = { x: number; y: number }
type Camera = Point & { z: number }
const clamp = (n: number) => Math.max(0.55, Math.min(3, n))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
function at(x: number, y: number) {
  return x + ',' + y
}
export function Board({ id, g, look, hidden, alive, mine, online }: Props) {
  const [mark, setMark] = useState(false)
  const initial = { x: (g.page[0] + 0.5) * W, y: (g.page[1] + 0.5) * H, z: 1 }
  const camera = useRef<Camera>(initial),
    [cam, render] = useState(initial)
  const root = useRef<HTMLDivElement>(null),
    pending = useRef(false)
  const pointers = useRef(new Map<number, Point>())
  const tap = useRef<{ pos: Point; world: Point; timer: number; turn: number } | null>(null)
  const lastTouch = useRef(0),
    lastMouse = useRef(0)
  const [flags, setFlags] = useState(() => worldNotes(localStorage, id, g))
  const publicMap = useMemo(() => new Map(g.opened.map(([x, y, n]) => [at(x, y), n])), [g.opened])
  const ghosts = new Set(hidden),
    recent = new Set(g.recent)
  const px = Math.floor(cam.x / W),
    py = Math.floor(cam.y / H)
  function cancel() {
    if (tap.current) clearTimeout(tap.current.timer)
    tap.current = null
  }
  function move(c: Camera) {
    camera.current = c
    render(c)
  }
  function go(x: number, y: number, z = camera.current.z) {
    cancel()
    move({ x: (x + 0.5) * W, y: (y + 0.5) * H, z })
  }
  function project(p: Point) {
    const r = root.current!.getBoundingClientRect(),
      c = camera.current
    return {
      x: c.x + (((p.x - r.left) / r.width - 0.5) * W) / c.z,
      y: c.y + (((p.y - r.top) / r.height - 0.5) * H) / c.z,
    }
  }
  function zoom(z: number, anchor?: Point) {
    cancel()
    const c = camera.current,
      newZ = clamp(z)
    if (!anchor) {
      move({ ...c, z: newZ })
      return
    }
    const w = project(anchor)
    move({ z: newZ, x: w.x + ((c.x - w.x) * c.z) / newZ, y: w.y + ((c.y - w.y) * c.z) / newZ })
  }
  useEffect(() => {
    if (px === g.page[0] && py === g.page[1]) return
    const t = setTimeout(() => send({ type: 'page', x: px, y: py }), 150)
    return () => clearTimeout(t)
  }, [px, py, g.page[0], g.page[1]])
  useEffect(() => {
    cancel()
    setFlags(worldNotes(localStorage, id, g))
  }, [g.turnId, g.phase, g.opened.length])
  useEffect(() => {
    const reset = () => {
      cancel()
      pointers.current.clear()
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      zoom(camera.current.z * Math.exp(-e.deltaY * 0.0018), { x: e.clientX, y: e.clientY })
    }
    const el = root.current!
    el.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('resize', reset)
    window.addEventListener('blur', reset)
    return () => {
      el.removeEventListener('wheel', wheel)
      window.removeEventListener('resize', reset)
      window.removeEventListener('blur', reset)
      reset()
    }
  }, [])
  function note(x: number, y: number) {
    if (!alive || g.phase !== 'play' || publicMap.has(at(x, y))) return
    setFlags(worldNotes(localStorage, id, g, at(x, y)))
  }
  async function open(x: number, y: number) {
    if (!alive || g.phase !== 'play' || pending.current || !online || publicMap.has(at(x, y))) return
    if (flags.has(at(x, y))) return notice('这里有你的旗子，请先拔旗')
    if (!mine) return notice('还没轮到你，可以先插旗')
    pending.current = true
    try {
      await send({ type: 'open', matchId: g.matchId, turnId: g.turnId, boardId: g.boardId, x, y })
    } finally {
      pending.current = false
    }
  }
  function act(x: number, y: number) {
    if (mark) note(x, y)
    else void open(x, y)
  }
  function down(e: PointerEvent) {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const mouse = e.pointerType === 'mouse',
      pos = { x: e.clientX, y: e.clientY }
    if (!mouse) lastTouch.current = Date.now()
    pointers.current.set(e.pointerId, pos)
    cancel()
    if (pointers.current.size > 1) return
    const cell = (e.target as Element).closest<HTMLElement>('[data-world]')
    if (!cell) return
    const [x, y] = cell.dataset.world!.split(',').map(Number)
    const timer = mouse
      ? 0
      : window.setTimeout(() => {
          cancel()
          note(x, y)
        }, 490)
    tap.current = { world: { x, y }, pos, timer, turn: g.turnId }
  }
  function drag(e: PointerEvent) {
    const pts = pointers.current,
      prev = pts.get(e.pointerId)
    if (!prev) return
    const pos = { x: e.clientX, y: e.clientY }
    if (tap.current && distance(pos, tap.current.pos) < 8) return
    cancel()
    const other = [...pts].find(([id]) => id !== e.pointerId)?.[1]
    const from = project(other ? midpoint(prev, other) : prev)
    if (other)
      zoom((camera.current.z * distance(pos, other)) / Math.max(1, distance(prev, other)), midpoint(prev, other))
    const to = project(other ? midpoint(pos, other) : pos),
      c = camera.current
    pts.set(e.pointerId, pos)
    move({ x: c.x + from.x - to.x, y: c.y + from.y - to.y, z: c.z })
  }
  function up(e: PointerEvent) {
    if (e.button !== 0) return
    pointers.current.delete(e.pointerId)
    if (e.pointerType !== 'mouse') lastTouch.current = Date.now()
    const t = tap.current
    cancel()
    if (t && t.turn === g.turnId && distance({ x: e.clientX, y: e.clientY }, t.pos) < 8) {
      if (e.pointerType === 'mouse') {
        const prev = lastMouse.current
        lastMouse.current = Date.now()
        if (Date.now() - prev < 240) return
      }
      act(t.world.x, t.world.y)
    }
  }
  const left = cam.x - W / (2 * cam.z),
    top = cam.y - H / (2 * cam.z)
  const cells = []
  for (let y = Math.floor(top); y < top + H / cam.z - 0.00001; y++)
    for (let x = Math.floor(left); x < left + W / cam.z - 0.00001; x++) {
      const k = at(x, y),
        n = publicMap.get(k) ?? -1,
        ghost = ghosts.has(k),
        flag = alive && n < 0 && flags.has(k)
      const col = x - px * W,
        row = y - py * H
      const i = row >= 0 && row < H && col >= 0 && col < W ? row * W + col : undefined
      const isOrigin = g.origin?.[0] === x && g.origin[1] === y
      cells.push(
        <button
          key={k}
          data-world={k}
          data-i={i}
          data-n={n}
          style={{
            left: ((x - left) * cam.z * 100) / W + '%',
            top: ((y - top) * cam.z * 100) / H + '%',
            width: (cam.z * 100) / W + '%',
            height: (cam.z * 100) / H + '%',
            fontSize: 6.25 * cam.z + 'cqw',
          }}
          aria-label={
            (i === undefined ? '坐标 ' + k : '第' + (row + 1) + '行第' + (col + 1) + '列') +
            ' ' +
            (ghost ? '透视雷' : flag ? '私旗' : n === 9 ? '已爆雷' : n < 0 ? '未开' : n)
          }
          className={
            'cell ' +
            (ghost ? 'ghost' : n === 9 ? 'blast open' : n < 0 ? 'closed' : 'open') +
            (recent.has(k) ? ' recent' : '') +
            (isOrigin ? ' origin' : '')
          }
          onContextMenu={(e) => {
            e.preventDefault()
            if (Date.now() - lastTouch.current > 850) note(x, y)
          }}
          onClick={(e) => {
            if (e.detail === 0 && Date.now() - lastTouch.current > 850) act(x, y)
          }}
          onKeyDown={(e) => {
            const d: Record<string, number[]> = {
              ArrowLeft: [-1, 0],
              ArrowRight: [1, 0],
              ArrowUp: [0, -1],
              ArrowDown: [0, 1],
            }
            if (e.key in d) {
              e.preventDefault()
              const [dx, dy] = d[e.key],
                a = x + dx,
                b = y + dy
              if (a < left || a + 1 > left + W / cam.z || b < top || b + 1 > top + H / cam.z)
                move({ ...cam, x: cam.x + dx, y: cam.y + dy })
              const focus = () => root.current?.querySelector<HTMLButtonElement>('[data-world="' + at(a, b) + '"]')
              if (focus()) focus()?.focus({ preventScroll: true })
              else requestAnimationFrame(() => focus()?.focus({ preventScroll: true }))
            }
            if (e.key.toLowerCase() === 'f' || e.key === 'Enter') {
              e.preventDefault()
              if (!e.repeat) {
                if (e.key === 'Enter') void open(x, y)
                else note(x, y)
              }
            }
          }}
        >
          {n === 9 || ghost ? (
            <Mark kind="mine" theme={look.mine} />
          ) : flag ? (
            <Mark kind="flag" theme={look.flag} />
          ) : n > 0 ? (
            n
          ) : (
            ''
          )}
        </button>,
      )
    }
  return (
    <div className="field">
      <div className="viewport">
        <div
          className={'board world b' + look.board}
          data-zoom={cam.z}
          ref={root}
          onPointerDown={down}
          onPointerMove={drag}
          onPointerUp={up}
          onPointerCancel={(e) => {
            pointers.current.delete(e.pointerId)
            cancel()
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          {cells}
        </div>
      </div>
      <div className="modes">
        {alive && (
          <>
            <button aria-pressed={!mark} onClick={() => setMark(false)}>
              <MousePointer2 />
              开格
            </button>
            <button aria-pressed={mark} onClick={() => setMark(true)}>
              <Flag />
              插旗
            </button>
          </>
        )}
        <button aria-label="缩小" onClick={() => zoom(cam.z / 1.35)}>
          <ZoomOut />
        </button>
        <button aria-label="放大拖动" onClick={() => zoom(cam.z * 1.35)}>
          <ZoomIn />
        </button>
        <button aria-label="复位" onClick={() => go(0, 0, 1)}>
          <Scan />
        </button>
      </div>
      <div className="pan">
        <button aria-label="向左" onClick={() => go(px - 1, py)}>
          ←
        </button>
        <button aria-label="向上" onClick={() => go(px, py - 1)}>
          ↑
        </button>
        <button title="最近落点" aria-label="定位最近落点" onClick={() => go(g.last[0], g.last[1], 1)}>
          ⌖ {px} , {py}
        </button>
        <button aria-label="向下" onClick={() => go(px, py + 1)}>
          ↓
        </button>
        <button aria-label="向右" onClick={() => go(px + 1, py)}>
          →
        </button>
      </div>
    </div>
  )
}
