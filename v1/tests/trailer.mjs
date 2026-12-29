// Record real matches only. Start after sign-in, never during account entry.
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
const path = '.cache/film-' + Date.now()
fs.mkdirSync(path)
const ff = process.env.FFMPEG || 'ffmpeg'
const archive = 'artifacts/public/BoomWithFriend-gameplay.mp4'
const frames = []
let active = false,
  recorder,
  startTime,
  current
export async function start(page) {
  startTime = performance.now()
  current = page
  active = true
  recorder = (async () => {
    while (active) {
      const image = await current.screenshot({ type: 'jpeg', quality: 95 })
      const file = 'frame-' + frames.length + '.jpg'
      fs.writeFileSync(path + '/' + file, image)
      frames.push({ file, time: (performance.now() - startTime) / 1000 })
      await delay(10)
    }
  })()
}
export async function stop() {
  active = false
  await recorder
}
export async function switchView(p) {
  current = p
}
function music(length) {
  // Original pentatonic plucks, bass and soft percussion in 4/4.
  const rate = 48000,
    count = Math.ceil(length * rate),
    wave = Buffer.alloc(count * 4)
  const note = [
    72, 76, 79, 81, 79, 76, 74, 67, 69, 72, 76, 79, 76, 74, 72, 67, 65, 69, 72, 76, 79, 81, 76, 72, 67, 71,
    74, 79, 81, 79, 74, 71,
  ]
  const bass = [48, 45, 41, 43],
    tau = 2 * Math.PI
  function tone(m, t) {
    return Math.sin(tau * 440 * 2 ** ((m - 69) / 12) * t)
  }
  for (let i = 0; i < count; i++) {
    const t = i / rate,
      n = Math.floor(t * 4),
      bar = Math.floor(n / 8) % 4,
      v = t % 0.25,
      b = t % 0.5
    const env = Math.min(1, v * 180) * Math.exp(-v * 14) * Math.min(1, (0.25 - v) * 90)
    const pluck = env * (tone(note[n % 32], v) + 0.22 * tone(note[n % 32] + 12, v))
    const low = Math.sin(Math.PI * b * 2) * tone(bass[bar] + (n % 8 >= 6 ? 7 : 0), b)
    const kick = Math.exp(-b * 23) * Math.sin(tau * (52 * b + 2 * (1 - Math.exp(-b * 48))))
    for (let ch = 0; ch < 2; ch++) {
      const echo = env * tone(note[(n + 30) % 32] + (ch ? 7 : 0), v)
      const sample =
        (pluck * 0.2 + echo * 0.052 + low * 0.16 + kick * 0.23) * Math.min(1, t * 12, (length - t) / 1.5)
      wave.writeInt16LE(Math.round(sample * 32760), i * 4 + ch * 2)
    }
  }
  fs.writeFileSync(path + '/music.raw', wave)
}
export async function finish() {
  await stop()
  const duration = frames.at(-1).time
  music(duration + 0.2)
  fs.writeFileSync(
    path + '/frames.txt',
    frames
      .map(
        ({ file, time }, i) =>
          "file '" + file + "'\nduration " + ((frames[i + 1]?.time ?? duration + 0.1) - time).toFixed(4),
      )
      .join('\n'),
  )
  const run = spawnSync(
    ff,
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      path + '/frames.txt',
      '-f',
      's16le',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-i',
      path + '/music.raw',
      '-vf',
      'fps=30,format=yuv420p',
      '-c:v',
      'libx264',
      '-threads',
      '4',
      '-preset',
      'veryfast',
      '-b:v',
      '8M',
      '-maxrate',
      '8M',
      '-minrate',
      '8M',
      '-bufsize',
      '8M',
      '-x264-params',
      'nal-hrd=cbr',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-shortest',
      '-movflags',
      '+faststart',
      archive,
    ],
    { windowsHide: true, stdio: 'inherit' },
  )
  if (run.status !== 0) throw Error('视频编码失败')
  console.log('PASS gameplay trailer', frames.length, duration)
}
