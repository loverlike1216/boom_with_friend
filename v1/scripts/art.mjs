import { chromium } from 'playwright'
import { build } from 'esbuild'
import fs from 'node:fs'
const path = 'artifacts/steam/art/'
for (const d of [path, '.cache/res/drawable']) fs.mkdirSync(d, { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage()
  await p.setContent('<!doctype html><meta charset="utf-8"><main id="art" class="t0"></main>')
  await p.addStyleTag({ path: 'apps/client/src/style.css' })
  await p.addStyleTag({ path: 'apps/client/src/board.css' })
  const js = await build({
    stdin: {
      contents: `import {createRoot} from 'react-dom/client';import {Hero} from './apps/client/src/Hero';import {Face,Mark} from './apps/client/src/art';createRoot(document.querySelector('main')).render(<><Hero theme={0}/><div className="token"><Face i={0}/></div><div className="friend"><Face i={1}/></div><div className="friend two"><Face i={3}/></div><div className="spark">✦</div><div className="spark next">✦</div></>)`,
      resolveDir: process.cwd(),
      loader: 'tsx',
    },
    jsx: 'automatic',
    bundle: true,
    write: false,
  })
  await p.addScriptTag({ content: js.outputFiles[0].text })
  await p.waitForSelector('.hero')
  await p.addStyleTag({
    content: `
body{margin:0;overflow:hidden}
#art{position:relative;display:grid;place-items:center;padding:0;width:100vw;height:100vh;background:radial-gradient(circle at 50% 40%,#fff8cc55 17%,transparent 68%),repeating-conic-gradient(from 8deg,#fff2ce 0deg 13deg,#ffdda2 13deg 26deg)}
#art .hero{position:absolute;top:50%;left:50%;transform:translate(-50%,-46%);width:min(98vw,123vh);margin:0;z-index:2}
#art .tagline,#art .token{display:none}
.friend{width:30vh;position:absolute;left:5%;bottom:10%;transform:rotate(-20deg)}
.friend.two{left:auto;right:4%;bottom:62%;transform:rotate(23deg)}
.friend svg,.token svg{width:100%;filter:drop-shadow(0 1vh #54353438)}
.spark{position:absolute;color:#f28748;left:13%;top:10%;font-size:15vh;line-height:1}
.spark.next{left:auto;right:16%;top:70%;color:#37a787}
#art.icon .hero,#art.icon .friend,#art.icon .spark,#art.logo .friend,#art.logo .spark,#art.logo .hero>*:not(h1):not(strong),#art.heroOnly h1,#art.heroOnly strong{display:none}
#art.icon,#art.logo{background:none}
#art.icon .token{display:block;background:#76e3bc;border:2.5vw solid #452d34;width:98vw;height:98vw;border-radius:25%}
#art.logo .hero{width:103vw;transform:translate(-50%,-64%)}
#art.logo h1{top:41%}
#art.logo strong{top:70%}
#art.heroOnly .hero{width:70vh;transform:translate(-50%,-35%)}
#art.heroOnly .friend{left:22%;bottom:20%}
#art.heroOnly .friend.two{left:auto;right:17%;bottom:50%}
#art.vertical .hero{width:100%;transform:translate(-50%,-52%)}
#art.vertical .friend{width:30vw;left:5%;bottom:3%}
#art.vertical .friend.two{left:auto;right:3%;bottom:auto;top:1%}
#art.vertical .spark{font-size:13vw}
#art.small .hero{width:64%;left:66%;transform:translate(-50%,-65%)}
#art.small .hero>*:not(h1):not(strong),#art.small .friend,#art.small .spark{display:none}
#art.small .token{display:block;position:absolute;width:36%;left:0}
#art.small strong{font-size:5.5cqw}
`,
  })
  async function write(name, width, height, cls = '', type = 'png') {
    await p.setViewportSize({ width, height })
    await p.locator('#art').evaluate((el, c) => (el.className = 't0 ' + c), cls)
    return p.screenshot({
      path: path + name + '.' + (type === 'jpeg' ? 'jpg' : 'png'),
      type,
      omitBackground: type === 'png',
    })
  }
  await write('header', 920, 430)
  await write('small', 462, 174, 'small')
  await write('main', 1232, 706)
  await write('vertical', 748, 896, 'vertical')
  await write('library-capsule', 600, 900, 'vertical')
  await write('library-hero', 3840, 1240, 'heroOnly')
  await write('library-logo', 1280, 720, 'logo')
  await write('app', 184, 184, 'icon', 'jpeg')
  const png = await write('shortcut', 256, 256, 'icon')
  fs.writeFileSync('.cache/res/drawable/boom.png', png)
  const header = Buffer.alloc(22)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(1, 4)
  header.writeUInt16LE(1, 10)
  header.writeUInt16LE(32, 12)
  header.writeUInt32LE(png.length, 14)
  header.writeUInt32LE(22, 18)
  fs.writeFileSync('.cache/boom.ico', Buffer.concat([header, png]))
} finally {
  await b.close()
}
