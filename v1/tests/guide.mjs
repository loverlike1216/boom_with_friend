import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'chrome'})
const dir='artifacts/public'
fs.mkdirSync(dir,{recursive:true})
try{
  const p=await browser.newPage()
  p.on('pageerror',e=>{throw e})
  await p.goto(pathToFileURL(resolve('docs/aliyun.html')).href)
  const total=()=>p.locator('#total').textContent()
  assert.match(await total(),/137.00.*141.00/)
  await p.pdf({path:dir+'/BoomWithFriend-aliyun.pdf',printBackground:true,preferCSSPageSize:true})
  await p.fill('#domain','demo123.cn')
  assert.match(await p.locator('#smtp').textContent(),/noreply@dm.demo123.cn/)
  await p.fill('#domain','https://x.invalid')
  assert.doesNotMatch(await p.locator('#init').textContent(),/invalid/)
  await p.fill('#b','30')
  await p.fill('#d','38')
  await p.fill('#e','1000')
  assert.match(await total(),/131.00.*139.00/)
  for (const width of [360,390,768,1366]){
    await p.setViewportSize({width,height:840})
    const size=await p.evaluate(()=>document.documentElement.scrollWidth)
    assert.equal(size,width)
  }
  await p.locator('input[type=checkbox]').first().check()
  await p.reload()
  assert.equal(await p.locator('#bar').getAttribute('value'),'1')
  console.log('PASS calculator, progress, domain validation, 360/390/768/1366 px and PDF export')
}finally{await browser.close()}
