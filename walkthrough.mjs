/** Record the actual demo from live interactions. Silent, with captions, 1920 by 1080. No third-party inputs or soundtrack. */
import {chromium} from 'playwright'
import {existsSync,readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const shell = `<html lang="en"><body style="margin:0;background:#202822;color:#fff9ec;font-family:system-ui">
 <iframe title="Birthday Relay" src="/demo" style="border:0;width:1160px;height:600px;border-radius:10px;position:absolute;top:14px;left:60px;background:#fffbf3"></iframe>
 <aside style="position:absolute;left:62px;right:60px;top:626px;height:84px;display:flex;gap:28px;align-items:center">
 <div style="font-size:14px;letter-spacing:.12em;font-weight:bold;width:150px;flex:none;color:#f7cf66" id="chapter"></div>
 <div style="font-size:25px;letter-spacing:-.02em;line-height:1.2" id="caption"></div>
 </aside>
 <div id="point" style="display:none;position:absolute;pointer-events:none;width:26px;height:26px;border:3px solid #173b31;outline:3px solid white;border-radius:100%;background:#ffce4fcc;transform:translate(-50%,-50%)"></div>
 </body></html>`
const site = createServer((request,response)=>{
  response.writeHead(200,{'content-type':'text/html; charset=utf-8'})
  response.end(request.url==='/demo' ? readFileSync('index.html') : shell)
})
await new Promise(done=>site.listen(0,'127.0.0.1',done))
const osChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser = await chromium.launch({executablePath: existsSync(osChrome) ? osChrome : undefined,
 headless: true, args:['--disable-gpu','--disable-background-networking','--renderer-process-limit=1']})
const rate = 10
const proc = spawn('ffmpeg',['-nostdin','-loglevel','error','-y','-threads','2','-filter_threads','1',
 '-f','image2pipe','-framerate',String(rate),'-vcodec','mjpeg','-i','-','-an','-c:v','libx264','-preset','veryfast',
 '-crf','18','-pix_fmt','yuv420p','-r','30','-movflags','+faststart','walkthrough.mp4'],{stdio:['pipe','inherit','inherit']})
const done = once(proc,'close')
let seconds = 0
try {
 const page = await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1.5})
 await page.clock.install({time:new Date('2027-03-01T03:00:00Z')})
 await page.goto(`http://127.0.0.1:${site.address().port}/`)
 page.setDefaultTimeout(5000)
 const frame = page.frameLocator('iframe')
 const q = selector=>frame.locator(selector)
 await q('#submit').waitFor()
 const cap = (chapter,caption)=>page.evaluate(({chapter,caption})=>{
    document.getElementById('chapter').textContent=chapter
    document.getElementById('caption').textContent=caption
 },{chapter,caption})
 let x = 640, y = 520
 const wait = async duration=>{
   seconds += duration
   const image = await page.screenshot({type:'jpeg',quality:93,animations:'disabled'})
   for(let n=0;n<Math.max(1,Math.round(duration*rate));n++){
     if(!proc.stdin.write(image)) await once(proc.stdin,'drain')
   }
 }
 const point = async (selector,ratio=.5)=>{
   const box=await q(selector).boundingBox()
   const endX=box.x+box.width*ratio
   const endY=box.y+box.height*.55
   for(let t=1;t<=4;t++){
     const f=1-(1-t/4)**2
     await page.evaluate(({x,y})=>Object.assign(document.getElementById('point').style,
       {display:'block',left:x+'px',top:y+'px'}),{x:x+(endX-x)*f,y:y+(endY-y)*f})
     await wait(0)
   }
   x=endX
   y=endY
   await wait(.4)
 }
 const hide = ()=>page.evaluate(()=>document.getElementById('point').style.display='none')
 const see = (selector,block='center')=>q(selector).evaluate((el,block)=>el.scrollIntoView({block}),block)
 const press = async (selector,ratio)=>{
   await point(selector,ratio)
   await q(selector).click()
   await hide()
 }

 await see('#reminder-link')
 await cap('01  THE REMINDER','Milo came home on 15 March. A year on, his family gets a reminder with a signed gift link.')
 await wait(3.2)
 await point('#reminder-link')
 await q('#reminder-link').click()
 await hide()
 await see('header','start')
 await cap('02  THE GIFT','The link fills the form: three shares, RM 24, for the cats and dogs who arrive at the shelter that day.')
 await wait(3.6)
 await cap('02  THE GIFT','They allow six more days, and ask for any share no animal uses to come back to them.')
 await press('#extend')
 await wait(1.2)
 await press('#refund')
 await wait(2.4)
 await page.clock.fastForward(1500)
 await see('#submit','end')
 await cap('03  CHECKOUT','Checkout runs in test mode. No real money moves. Decline first: nothing is charged.')
 await press('#submit',.8)
 await see('header','start')
 await wait(2.6)
 await press('#decline')
 await wait(2.6)
 await cap('03  CHECKOUT','Approve. The bank answers the shelter’s ledger with a signed message. Only that marks a gift paid.')
 await press('#approve')
 await wait(5.5)
 await cap('04  THE SHELTER','At the shelter’s desk the gift is listed. Nothing counts as ready until its dates have passed.')
 await see('#desk','start')
 await wait(5)
 await cap('04  THE SHELTER','Move the clock past 21 March. Staff enter each day’s arrivals from their intake log.')
 await see('#arrivals-note')
 await press('#jump')
 await wait(1.8)
 for(const [index,count] of [[0,'1'],[1,'0'],[2,'1'],[3,'0'],[4,'0'],[5,'0'],[6,'0']]){
   await q('#arrivals input').nth(index).fill(count)
   if(index<3) await wait(.6)
 }
 await wait(1.2)
 await press('#confirm')
 await see('#desk','start')
 await cap('04  THE SHELTER','Two shares matched an arrival. The third goes back to the donor, as they asked. RM 15.46 is ready for the shelter.')
 await wait(7)
 await cap('05  ABUSE','Six attacks, run live. Forty bot orders: all refused. A bot that fakes a person: stopped after three unpaid gifts.')
 await see('#attack')
 await press('#attack')
 await see('#attacks')
 await wait(7)
 await cap('05  ABUSE','Forty devices on one date: 34 flagged for a person to check. A forged “paid” message is refused. A repeat is counted once.')
 await wait(7)
 await cap('06  ANY SHELTER','A shelter can paste its own daily counts. Here, a made-up small rescue with one arrival every two days.')
 await see('#own')
 await q('#own summary').click()
 await press('#sample-small')
 await see('#own')
 await wait(5.5)
 await q('#back').click()
 await q('#pet').fill('Pip')
 await q('#pet').blur()
 await see('header','start')
 await cap('06  ANY SHELTER','The calendar is rebuilt in the tab. The form shows the odds for the day and the week, and ticks the seven-day window.')
 await point('#source',.3)
 await wait(7)
 await hide()
 await cap('07  EVIDENCE','Replayed on 7,279 real arrivals, six more days matched 1,543 more shares. That is the permission, not the forecast.')
 await see('#study','start')
 await wait(7.5)
 await cap('07  EVIDENCE','Where the forecast loses is on the page. A plain month average was ahead in three of four test periods.')
 await q('#misses summary').click()
 await see('#misses','start')
 await wait(8)
 await cap('08  COST','A static page with no model to run. Per 1,000 invited adopters, three cases: RM 73, RM 445 or RM 1,929 left for the shelter.')
 await q('#misses summary').click()
 await q('#costs summary').click()
 await see('#costs','start')
 await wait(7.5)
 await cap('08  COST','Small for one shelter: about RM 83 a year. Across 89,000 adopters, about RM 39,600. It suits a platform, not one rescue.')
 await wait(7.5)
 await see('header','start')
 await cap('ZEEL PATEL','Birthday Relay · Give the date you met. Test mode: the bank, the shelter account and the reminder are simulated.')
 await wait(4.5)
} finally {
 proc.stdin.end()
 await browser.close()
 site.close()
 const [exitCode]=await done
 if(exitCode!==0) throw new Error('Video failed')
 console.log(`Recorded about ${Math.round(seconds)} seconds.`)
}
