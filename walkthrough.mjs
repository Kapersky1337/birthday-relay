/** Record the actual demo. No third-party inputs, services or soundtrack. */
import {chromium} from 'playwright'
import {existsSync,readFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const osChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = await chromium.launch({executablePath: existsSync(osChrome) ? osChrome : undefined,
 headless: true, args:['--disable-gpu','--disable-background-networking','--renderer-process-limit=1']})
const rate = 6
const proc = spawn('ffmpeg',['-nostdin','-loglevel','error','-y','-threads','1','-filter_threads','1',
 '-f','image2pipe','-framerate',String(rate),'-vcodec','mjpeg','-i','-','-an','-c:v','libx264','-preset','veryfast',
 '-crf','17','-pix_fmt','yuv420p','-threads','1','-movflags','+faststart','walkthrough.mp4'],{stdio:['pipe','inherit','inherit']})
const done = once(proc,'close')
try {
 const page = await browser.newPage({viewport:{width:1600,height:900},offline:true})
 await page.setContent(`<html lang="en"><body style="margin:0;background:#202822;color:#fff9ec;font-family:system-ui">
 <iframe title="Birthday Relay" style="border:0;width:1440px;height:752px;border-radius:12px;position:absolute;top:20px;left:80px;"></iframe>
 <aside style="position:absolute;left:84px;right:80px;top:794px;display:flex;gap:38px;align-items:center">
 <div style="font-size:18px;letter-spacing:.12em;font-weight:bold;width:196px;color:#f7cf66" id="chapter"></div>
 <div style="font-size:31px;letter-spacing:-.025em;line-height:1.18;max-width:1135px" id="caption"></div>
 </aside>
 <div id="point" style="display:none;position:absolute;pointer-events:none;width:32px;height:32px;border:3px solid #173b31;outline:3px solid white;border-radius:100%;background:#ffce4fcc;transform:translate(-50%,-50%)"></div>
 </body></html>`)
 await page.locator('iframe').evaluate((f,source)=>{f.srcdoc=source},readFileSync('index.html','utf8'))
 page.setDefaultTimeout(5000)
 const frame = page.frameLocator('iframe')
 const q = selector=>frame.locator(selector)
 await q('#submit').waitFor()
 const cap = (chapter,caption)=>page.evaluate(({chapter,caption})=>{
    document.getElementById('chapter').textContent=chapter
    document.getElementById('caption').textContent=caption
 },{chapter,caption})
 let x = 750, y = 640
 const wait = async seconds=>{
   const frame = await page.screenshot({type:'jpeg',quality:95,animations:'disabled'})
   for(let n=0;n<Math.max(1,Math.round(seconds*rate));n++){
     if(!proc.stdin.write(frame)) await once(proc.stdin,'drain')
   }
 }
 const point = async (selector,ratio=.5)=>{
   const box=await q(selector).boundingBox()
   const endX=box.x+box.width*ratio
   const endY=box.y+box.height*.55
   for(let t=1;t<=3;t++){
     const f=1-(1-t/3)**2
     await page.evaluate(({x,y})=>Object.assign(document.getElementById('point').style,
       {display:'block',left:x+'px',top:y+'px'}),{x:x+(endX-x)*f,y:y+(endY-y)*f})
     await wait(0)
   }
   x=endX
   y=endY
   await wait(.35)
 }
 const hide = ()=>page.evaluate(()=>document.getElementById('point').style.display='none')
 await cap('01  THE GIFT','What if the date you brought your pet home could help the next animal through a shelter door?')
 await wait(4.7)
 await point('#pet')
 await q('#pet').fill('Milo')
 await q('#pet').blur()
 await hide()
 await cap('01  THE GIFT','Milo came home on 14 March. His family wants to give three shares of first-day care in his honor.')
 await wait(2)
 await point('#date',.7)
 await q('#date').fill('2027-03-14')
 await q('#date').blur()
 await hide()
 await wait(3.5)
 await cap('02  FORECAST','Three years of shelter records guide the suggested targets. Try the next date and the forecast changes.')
 await point('#week button:nth-child(5)')
 await q('#week button:nth-child(5)').click()
 await hide()
 await wait(2)
 await q('#week button:nth-child(3)').click()
 await wait(2)
 await cap('03  PERMISSION','Start with one day. If one animal arrives, only one of the three RM 8 shares is used.')
 await point('#submit',.79)
 await q('#submit').click()
 await hide()
 await wait(4.8)
 await cap('03  PERMISSION','Now let the pledge run through 20 March. This is optional. Nothing carries past the chosen deadline.')
 await q('#back').click()
 await point('#extend')
 await q('#extend').check()
 await hide()
 await wait(3.8)
 await q('#submit').click()
 await cap('04  RECEIPT','One arrival today, five tomorrow. All three shares match. The next day’s five arrivals split two shares equally.')
 await wait(5)
 await cap('04  RECEIPT','Change arrivals to zero and unused shares expire. This demo never collects money.')
 await point('#later')
 await q('#later').fill('0')
 await q('#intake').fill('0')
 await q('#intake').blur()
 await hide()
 await wait(3.5)
 await cap('05  EVIDENCE','Replay 7,200 simulated pledges against three years of real Sonoma shelter records.')
 await point('header a[href="#study"]')
 await q('#study').evaluate(el=>el.scrollIntoView())
 await hide()
 await wait(3.8)
 await cap('05  EVIDENCE','On the same forecast, six extra days of permission match 1,543 additional shares. No new pledges.')
 await wait(5.5)
 await cap('05  EVIDENCE','The model beat an even calendar by just 149 weekly matches. Consent made the larger difference.')
 await wait(5.3)
 await cap('06  REPLICATION','Try Austin with budgets based on past years. Here the even calendar beat the weekly forecast by 19.')
 await point('#test')
 await q('#test').selectOption('austin')
 await hide()
 await wait(5)
 await cap('06  REPLICATION','What if only 10% of previous adopters return? We tested that on 1,685 Sonoma anniversary dates.')
 await q('summary').first().click()
 await q('#anniversary').evaluate(el=>el.scrollIntoView({block:'center'}))
 await wait(4.5)
 await cap('06  REPLICATION','Capping gifts at the forecast would have blocked 37 viable shares on average. That’s why the targets are suggestions.')
 await wait(5.5)
 await q('summary').first().click()
 await q('summary').nth(1).click()
 await q('#cert').evaluate(el=>el.scrollIntoView({block:'center'}))
 await cap('07  PROOF','Download a certificate. The browser checks that no schedule could match more shares under the tested conditions.')
 await wait(5)
 await q('#limits summary').click()
 await q('#one-short').click()
 await q('#cost-test').evaluate(el=>el.scrollIntoView({block:'center'}))
 await cap('07  PROOF','The last match takes 27 additional permissions, even if the shelter could see every future arrival.')
 await wait(5)
 await q('#every-match').click()
 await cap('07  PROOF','To reach the maximum, at least 2,748 shares need permission to move. That means fewer exact anniversaries.')
 await wait(5)
 await q('#chain').evaluate(el=>el.scrollIntoView({block:'center'}))
 await cap('07  THE RELAY','An unused February share starts a chain. Each share moves six days or less.')
 for(const i of [0,1,3,8,15,20,27]){
   await q('#route button').nth(i).click()
   await wait(0.9)
 }
 await cap('07  THE RELAY','One more July arrival fits. These are two possible schedules. We never move a settled gift.')
 await wait(4)
 await q('header').evaluate(el=>el.scrollIntoView())
 await q('#back').click()
 await q('#pet').blur()
 await cap('08  COST','A static page. No paid inference. With 20 households pledging RM 24 each, 80% matching would yield RM 384 before collection losses.')
 await wait(6.5)
 await cap('ZEEL PATEL','Birthday Relay  ·  A gift for the day your pet came home. All payments and donor behavior are simulated.')
 await wait(4.2)
} finally {
 proc.stdin.end()
 await browser.close()
 const [exitCode]=await done
 if(exitCode!==0) throw new Error('Video failed')
}
