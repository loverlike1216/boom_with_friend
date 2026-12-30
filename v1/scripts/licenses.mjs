import fs from 'node:fs'
import path from 'node:path'
const entries = []
for (const [p, meta] of Object.entries(JSON.parse(fs.readFileSync('package-lock.json')).packages)) {
  if (!p.includes('node_modules/') || meta.dev || meta.link || !fs.existsSync(p)) continue
  const file = fs.readdirSync(p).find((n) => /^license(?:\.\w+)?$/i.test(n))
  entries.push(
    [p.split('node_modules/').at(-1), meta.version, meta.license].join(' ') +
      '\n' +
      (file ? fs.readFileSync(path.join(p, file), 'utf8') : ''),
  )
}
fs.writeFileSync('apps/client/dist/licenses.txt', entries.join('\n\n'))
