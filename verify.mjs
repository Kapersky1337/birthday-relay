import {chromium} from 'playwright'
import {existsSync,readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {pathToFileURL} from 'node:url'
const system = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = await chromium.launch({executablePath: existsSync(system) ? system : undefined, headless:true, args:['--disable-gpu','--renderer-process-limit=1','--disable-background-networking']})
try {
 const page = await browser.newPage({viewport:{width:1440,height:810},offline:true})
 const issues = []
 page.on('pageerror',err=>issues.push(err.message))
 page.on('request',req=> { if (/^https?:/.test(req.url())) issues.push(req.url()) })
 const q = s=>page.locator(s)
 await page.goto(pathToFileURL(process.cwd()+'/index.html').href)
 await page.screenshot({path:'cover.png'})
 await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
 const audit = async()=>{
   const violations = await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target[0])]))
   if(violations.length) issues.push(violations)
 }
 await audit()
 assert.equal(await q('#difference').innerText(),'+1,543')
 await q('#pet').fill('Poppy')
 await q('#date').fill('2027-03-14')
 await q('#plus').click()
 assert.equal(await q('#warning').isVisible(),true)
 await q('#minus').click()
 await q('#extend').check()
 await q('#submit').click()
 await q('#intake').fill('0')
 await q('#later').fill('5')
 assert.equal(await q('#settlement').innerText(),'RM 24 matched · RM 0 unused')
 assert.match(await q('#explain').innerText(),/3\/5 share/)
 await page.screenshot({path:'receipt.png'})
 await audit()
 const [pic] = await Promise.all([page.waitForEvent('download',{timeout:4000}),q('#save').click()])
 const bytes = readFileSync(await pic.path())
 assert.ok(bytes.length > 10000)
 assert.equal(bytes.toString('ascii',1,4),'PNG')
 await q('#intake').fill('-1')
 assert.match(await q('#settlement').innerText(), /whole numbers/)
 await q('#intake').fill('1')
 await q('#back').click()
 await q('#date').fill('2027-12-30')
 assert.equal(await q('#extend').isChecked(),false)
 await q('#extend').check()
 assert.match(await q('#permission').innerText(),/31 Dec/)
 await q('#date').fill('2027-12-31')
 assert.equal(await q('#extend').isDisabled(), true)
 assert.equal(await q('#extend').isChecked(),false)
 await q('#submit').click()
 assert.equal(await q('#settlement').innerText(),'RM 8 matched · RM 16 unused')
 await q('#back').click()
 await q('#date').fill('2028-01-01')
 assert.equal(await q('#submit').isDisabled(),true)
 await q('#date').fill('2027-06-18')
 await q('#date').blur()
 await q('header a[href="#study"]').click()
 await page.screenshot({path:'evidence.png'})
 for(const site of ['main','austin','sonoma']) {
   await q('#test').selectOption(site)
   if(site==='austin') {
     assert.equal(await q('#difference').innerText(),'+4,752')
     assert.match(await q('#contrast').innerText(),/19 fewer/)
   }
   for (const opt of (site==='main'?['1800','2400','3000']:['2400'])) {
     if (site==='main') await q('#budget').selectOption(opt)
     for(const year of await q('#year option').evaluateAll(o=>o.map(v=>v.value))) {
       await q('#year').selectOption(year)
       assert.match(await q('#difference').innerText(),/^\+[\d,]+$/)
     }
   }
 }
 await q('summary').first().click()
 assert.match(await q('#anniversary').innerText(),/501/)
 await q('summary').nth(1).click()
 const [proof] = await Promise.all([page.waitForEvent('download',{timeout:4000}),q('#download').click()])
 assert.equal(JSON.parse(readFileSync(await proof.path()))[2].bound,2369)
 await q('#limits summary').click()
 for(const [action,best,late] of [[null,'6,768','1,543'],['keep-date','6,606','1,195'],['one-short','6,953','2,721'],['every-match','6,954','2,748']]){
   if(action)await q('#'+action).click()
   assert.equal(await q('#best').innerText(),best)
   assert.equal(await q('#deferred').innerText(),late+' later')
 }
 await q('#permits').press('Home')
 assert.equal(await q('#best').innerText(),'5,411')
 await q('#one-short').click()
 assert.match(await q('#frontier-cost').innerText(),/27 more permissions/)
 assert.match(await q('#quarter-check').innerText(),/50,671/)
 assert.equal(await q('#route button').count(),28)
 assert.equal(await q('#prev-move').isDisabled(),true)
 assert.match(await q('#leg').innerText(),/26 Feb/)
 await q('#next-move').click()
 assert.match(await q('#leg').innerText(),/4 Mar/)
 await q('#prev-move').click()
 for(let step=0;step<28;step++){
   await q('#route button').nth(step).click()
   assert.match(await q('#switch').innerText(),/[1-6] days? after/)
 }
 assert.match(await q('#switch').innerText(),/14 Jul/)
 assert.equal(await q('#next-move').isDisabled(),true)
 await q('#chain').screenshot({path:'chain.png'})
 await q('#cost-test').screenshot({path:'cost.png'})
 const [costs]=await Promise.all([page.waitForEvent('download',{timeout:4000}),q('#save-cost').click()])
 assert.equal(JSON.parse(readFileSync(await costs.path())).consent['2023'].at(-1)[0],27)
 await audit()
 await page.setViewportSize({width:390,height:844})
 await page.goto(pathToFileURL(process.cwd()+'/index.html').href)
 await page.screenshot({path:'mobile.png',fullPage:true})
 await q('#limits summary').click()
 for(const width of [320,375,390,768,1024,1280,1440]) {
   await page.setViewportSize({width,height:840})
   await q('#pet').fill('ABCDEFGHIJKLMNOPQRSTUVWXYZ')
   if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)) issues.push('Overflow at '+width)
 }
 console.log(JSON.stringify(issues))
 assert.equal(issues.length,0)
 console.log('Verified offline, receipts, dates, permission expiry, zero & invalid counts, scenarios, downloads, axe and 7 display widths.')
} finally {
 await browser.close()
}
