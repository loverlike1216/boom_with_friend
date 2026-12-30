import { build } from 'esbuild'
import { chromium } from 'playwright'
import fs from 'node:fs'
const b = await chromium.launch({ channel: 'chrome' })
const page = await b.newPage({ viewport: { width: 1230, height: 608 } })
await page.setContent(
  '<style>*{box-sizing:border-box}body{margin:0;display:flex;justify-content:space-around;background:#f9edce;color:#493434;text-align:center}section{width:380px}</style><main style="display:contents"></main>',
)
await page.addStyleTag({ path: 'apps/client/src/board.css' })
const r = await build({
  stdin: {
    contents: `import {createRoot} from 'react-dom/client';import {Mark,themes} from './apps/client/src/art';createRoot(document.querySelector('main')).render(themes.map((name,t)=><section key={name}><h2>{name}</h2><div className={'board b'+t}>{Array.from({length:108},(_,i)=>{const n=[0,0,0,1,-1,-1,-1,-1,-1,0,0,0,1,-1,9,-1,-1,-1,1,1,0,1,2,2,2,1,1,-1,1,0,0,0,0,0,0,0,-1,2,1,1,1,1,1,0,0,-1,-1,-1,-1,-1,-1,2,1,1][i]??-1;return <button key={i} className={'cell '+(n===9?'blast':n===-1?'closed':'')} data-n={n}>{i===4||n===9?<Mark kind={n===9?'mine':'flag'} theme={t}/>:n>0?n:''}</button>})}</div></section>))`,
    resolveDir: process.cwd(),
    loader: 'tsx',
  },
  jsx: 'automatic',
  bundle: true,
  write: false,
})
await page.addScriptTag({ content: r.outputFiles[0].text })
await page.waitForSelector('.board')
await page.screenshot({ path: 'artifacts/reports/samples.png' })
await b.close()
