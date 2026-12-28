import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import os from 'node:os'

export async function launch() {
  const browser=await chromium.launch({
    headless:!process.env.PALM_HEADED,
    executablePath:process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  })
  console.log(JSON.stringify({browser:browser.version(),cpu:os.cpus()[0].model,os:os.platform(),node:process.version}))
  return browser
}
export async function board(browser) {
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('https://**',route=>route.abort())
  await page.goto(process.env.PALM_URL||'http://127.0.0.1:4174')
  await page.click('#lib-close')
  await page.waitForFunction('!library.open && ready')
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  async function memory(){
    if(errors.length)throw Error(errors.join('\n'))
    await cdp.send('HeapProfiler.collectGarbage')
    const {metrics}=await cdp.send('Performance.getMetrics')
    return {heapMiB:+(metrics.find(m=>m.name==='JSHeapUsedSize').value/1048576).toFixed(2),
      dom:await page.evaluate(()=>document.querySelectorAll('*').length)}
  }
  return {page,memory}
}
