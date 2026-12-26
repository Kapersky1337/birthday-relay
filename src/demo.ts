interface Day { date: string; slots: number; mean: number }
interface Result {
  year: number; model: string; annual: number; budget: number; records: number;
  locked: number; full: number; ceiling: number; "50"?: number[];
}
interface Secondary {
  site: string; year: number; budget: number; records: number; pool: number;
  flat: number[]; month: number[]; weekday: number[]
}
interface Proof {
  year: number; plan: number[]; actual: number[]; matched: number[]; days: number[]; bound: number
}
interface Anniversary { percent:number; requested:number; capFlex:number; openLocked:number; openFlex:number }
declare const DATABASE: { days: Day[]; results: Result[]; secondary: Secondary[]; proof: Proof[]; anniversaries: Anniversary[]; relay: [number,number|null,number][]; consent: Record<string,[number,number][]>; quarter: {site:string;ranked:number;random:number}[] }
const { days, results, secondary, proof, anniversaries } = DATABASE
const get = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const element = document.getElementById(id)
  if (!element) throw new Error('Missing ' + id)
  return element as T
}
const input = (id: string) => get<HTMLInputElement>(id)
const button = (id: string) => get<HTMLButtonElement>(id)
const select = (id: string) => get<HTMLSelectElement>(id)
const put = (id: string, value: string) => { get(id).textContent = value }
const fmt = (n: number) => n.toLocaleString('en-US')
const unit = (n: number) => n === 1 ? 'share' : 'shares'
const short = (index: number, weekday = false) =>
  new Date(days[index].date + 'T12:00:00Z').toLocaleDateString('en-GB', {
    timeZone:'UTC', weekday: weekday ? 'short' : undefined, day:'numeric', month:'short'
  })
const ix = () => days.findIndex(d => d.date === input('date').value)
const pet = () => input('pet').value.trim() || 'a dear friend'
let shares = 3
function update() {
  const i = ix()
  button('submit').disabled = i < 0
  put('dedication', pet())
  get('week').replaceChildren()
  get('warning').hidden = true
  if (i < 0) {
    put('forecast','Choose a date from 1 January to 31 December 2027.')
    put('stamp','2027')
    put('window','Allow up to six more days')
    put('permission','Select a valid date to see the exact limit.')
    ;['extend', 'minus', 'plus'].forEach(id => get<HTMLInputElement>(id).disabled = true)
    put('submit', 'Choose a valid date')
    return
  }
  const { slots, mean } = days[i]
  const end = Math.min(i+6,364)

  if (end === i) input('extend').checked = false
  input('extend').disabled = end === i
  const extended = input('extend').checked
  put('stamp', short(i))
  put('forecast', `${short(i,true)} · ${mean.toFixed(1)} arrivals forecast · ${slots} shares suggested`)
  const first = Math.max(0,Math.min(358,i-3))
  for (let j = first; j < first+7; j++) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'text-center rounded-lg p-1 min-h-14 text-xs ' +
      (j === i ? 'bg-[#f7d373] text-[#2b2d20]' : 'bg-[#f6f5ef] hover:bg-[#f4ead4] text-[#475045]')
    b.setAttribute('aria-pressed',String(j === i))
    b.setAttribute('aria-description','Suggested shares for '+short(j,true))
    const top = document.createElement('span')
    top.className = 'block text-[10px] whitespace-nowrap'
    top.textContent = short(j)
    const bottom = document.createElement('strong')
    bottom.className = 'block mt-1 text-base'
    bottom.textContent = String(days[j].slots)
    b.append(top,bottom)
    b.onclick = () => {
      if (i !== j) input('extend').checked = false
      input('date').value = days[j].date
      update()
      get('week').querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true})
    }
    get('week').append(b)
  }
  put('units',`${shares} ${unit(shares)} · RM ${shares*8}`)
  put('amount',String(shares))
  button('minus').disabled = shares <= 1
  button('plus').disabled = shares >= 9
  if (shares > slots) {
    put('warning', 'Above the suggested target. Some shares may expire unused.')
    get('warning').hidden = false
  }
  put('window', end === i ? 'This campaign ends on 31 Dec' : `Allow matches through ${short(end)}`)
  put('permission', extended ? `Any date from ${short(i)} through ${short(end)} may use my shares. Earlier expiries go first. My shares can move even if an animal arrives on my date.` :
    `Only arrivals on ${short(i)} can use my shares. Unused shares cost me nothing.`)
  put('submit',`Simulate pledge · Up to RM ${shares*8} →`)
}
function settle() {
  const now = input('intake')
  const next = input('later')
  const later = input('extend').checked
  if (!now.value || !now.validity.valid || (later && (!next.value || !next.validity.valid))) {
    put('settlement', 'Enter whole numbers from 0 to 9,999.')
    put('explain', '')
    return
  }
  const count = now.valueAsNumber
  const a = Math.min(count,shares)
  const b = later ? Math.min(next.valueAsNumber,shares-a) : 0
  const credit = (n: number, s: number) => n === 0 ? 'no arrivals' : `${s}/${n} share per arrival`
  const use = a+b
  put('settlement', `RM ${8*use} matched · RM ${8*(shares-use)} unused`)
  put('explain', `${short(ix())} • ${credit(count,a)}.` +
      (later ? ` ${short(ix()+1)} • ${credit(next.valueAsNumber,b)}.` : ' All other dates are excluded.'))
}
get<HTMLFormElement>('pledge').onsubmit = e => {
  e.preventDefault()
  update()
  if (ix() < 0) return
  const extended = input('extend').checked
  get('pledge').hidden = true
  get('ticket').hidden = false
  put('receipt',`For ${pet()}`)
  get('receipt').classList.add('break-words')
  put('limit',`Up to RM ${shares*8} · ${shares} ${unit(shares)}`)
  put('terms', extended ?
    `Available ${short(ix())} through ${short(Math.min(364,ix()+6))} 2027, inclusive. Earliest expiry first.` :
    `Available only on ${short(ix())} 2027. Your permission expires at the end of that day.`)
  get('laterLabel').hidden = !extended
  settle()
  get('receipt').focus({preventScroll:true})
  if (window.innerWidth < 1024) get('ticket').scrollIntoView({block:'center'})
}
button('back').onclick = () => {
  get('ticket').hidden = true
  get('pledge').hidden = false
  input('pet').focus()
}
button('plus').onclick = () => { shares++; update() }
button('minus').onclick = () => { shares = Math.max(1,shares-1); update() }
input('pet').oninput = () => put('dedication', pet())
input('date').oninput = () => { input('extend').checked = false; update() }
input('extend').onchange = update
input('intake').oninput = settle
input('later').oninput = settle
function download(file: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = file
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
button('save').onclick = () => {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 730
  const ctx = canvas.getContext('2d')
  const dog = document.querySelector('main svg')
  if (!ctx || !dog) return
  const image = new Image()
  image.onload = () => {
    ctx.fillStyle = '#f6ce61'
    ctx.fillRect(0,0,1200,620)
    ctx.drawImage(image,0,0,1200,624)
    ctx.fillStyle = '#202822'
    ctx.font = 'bold 28px sans-serif'
    ctx.fillText('BIRTHDAY RELAY',62,96)
    ctx.font = 'italic 86px Georgia, serif'
    ctx.fillText('For ' + pet(),60,236,390)
    ctx.font = 'bold 44px sans-serif'
    ctx.fillText(short(ix()) + ' 2027',64,320)
    ctx.fillStyle = '#193f33'
    ctx.fillRect(0,620,1200,110)
    ctx.fillStyle = '#fffbf3'
    ctx.font = '30px sans-serif'
    ctx.fillText('A first-day care pledge · Sample only · No payment taken',62,688)
    canvas.toBlob(blob=> { if (blob) download('birthday-relay.png',blob) })
  }
  image.src = 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
    new XMLSerializer().serializeToString(dog).replace('<svg ', '<svg width="1200" height="624" '))
}
const sum = (v: number[]) => v.reduce((a,b)=>a+b,0)
function check(p: Proof) {
  const covered = new Set(p.days)
  const charged = sum(p.days.map(i=>p.actual[i]))
  const exposed = sum(p.plan.map((n,i)=>p.actual.slice(i,i+7).every((_,j)=>covered.has(i+j)) ? 0 : n))
  const queue: number[] = []
  const feasible = p.plan.every((n,i)=>{
    while (queue.length && queue[0] < i) queue.shift()
    for (let j=0;j<n;j++) queue.push(i+6)
    if (p.matched[i]>p.actual[i] || p.matched[i]>queue.length || p.matched[i]<0) return false
    queue.splice(0,p.matched[i])
    return true
  })
  if (!feasible || sum(p.matched)!==p.bound || charged+exposed!==p.bound)
    throw new Error('Source data failed certificate verification')
  return {charged,exposed}
}
const checks = proof.map(check)
const paid = sum(checks.slice(0,3).map(x=>x.charged))
const rest = sum(checks.slice(0,3).map(x=>x.exposed))
put('cert', `For the 2023–25 Sonoma weekday targets at 2,400 pledges per year, this browser checked a mathematical limit. A set of dates holds ${fmt(paid)} intake records. Only ${fmt(rest)} shares are allowed to leave those dates or start elsewhere. Together they cap all possible schedules at ${fmt(paid+rest)} matches. The earliest-expiry rule reaches that limit. The file contains the dates as zero-based day numbers, capacities and matched counts for each year, plus January–November 2026.`)
button('download').onclick = () => download('relay-proof.json',new Blob([JSON.stringify(proof)],{type:'application/json'}))
function resetYears() {
  const austin = select('test').value === 'austin'
  const fixed = select('test').value === 'main'
  get('budgetLabel').hidden = !fixed
  const years = austin ? ['2020','2021','2022','2023','2024'] : ['2023','2024','2025']
  select('year').replaceChildren(new Option(austin ? '2020–24' : '2023–25','all'),
    ...years.map(y=>new Option(y,y)))
  if (fixed) select('year').add(new Option('Jan–Nov 2026','2026'))
  render()
}
function render() {
  const site = select('test').value
  const annual = Number(select('budget').value)
  const year = select('year').value
  const valid = (y: number) => year === 'all' ? y !== 2026 : y === Number(year)
  const fixed = site === 'main'
  const sub = secondary.filter(r=> r.site.toLowerCase() === site && valid(r.year))
  const rows = results.filter(r=> r.annual === annual && valid(r.year))
  const week = rows.filter(r=>r.model==='weekday')
  const budget = sum((fixed ? week : sub).map(r=>r.budget))
  const records = sum((fixed ? week : sub).map(r=>r.records))
  const val = (m:'flat'|'month'|'weekday', flexible:boolean) => fixed ?
    sum(rows.filter(r=>r.model===m).map(r=>flexible ? r.full : r.locked)) :
    sum(sub.map(r=>r[m][Number(flexible)]))
  const pooled = fixed ? sum(week.map(r=>r.ceiling)) : sum(sub.map(r=>r.pool))
  const same = val('weekday',false)
  const full = val('weekday',true)
  const extra = full-same
  const rowsToDraw: [string,number][] = [
    ['Even dates · one day',val('flat',false)],
    ['Weekday forecast · one day',same],
    ['Even dates · seven days',val('flat',true)],
    ['Month forecast · seven days',val('month',true)],
    ['Weekday forecast · seven days',full],
    ['Unrestricted annual pool',pooled]
  ]
  const bars = get('bars')
  bars.replaceChildren()
  rowsToDraw.forEach(([title,n],index)=>{
    const line = document.createElement('div')
    const label = document.createElement('p')
    label.className = 'flex justify-between gap-3 items-center text-sm'
    label.textContent = title
    const score = document.createElement('span')
    score.className = 'font-bold tabular-nums'
    score.textContent = fmt(n)
    label.append(score)
    const track = document.createElement('div')
    track.className = 'rounded-full mt-1 h-2 bg-white/15'
    const fill = document.createElement('div')
    fill.className = 'rounded-full h-full ' + (index===4 ? 'bg-[#f7d170]' : index===5 ? 'bg-[#a8baae]' : 'bg-[#d9e8da]')
    fill.style.width = (100*n/budget)+'%'
    track.append(fill)
    line.append(label,track)
    bars.append(line)
  })
  put('difference', '+'+fmt(extra))
  put('finding', `additional shares matched when everyone allows six more days, using the same weekday forecast.`)
  const delta = full-val('flat',true)
  put('contrast',delta === 0 ? 'An even calendar tied the forecast with the same permission.' :
    `With seven-day permission, the weekday forecast matched ${fmt(Math.abs(delta))} ${delta>0?'more':'fewer'} than simply spreading pledges evenly.`)
  const mean = fixed && annual===2400 ? Math.round(sum(week.map(r=>r['50']?.[1] ?? 0))) : null
  put('sample', `${fmt(budget)} simulated shares · ${fmt(records)} recorded arrivals. ` +
    (mean ? `With only half the shares randomly extended, the weekday forecast averaged ${fmt(mean)} matches across 100 simulations per year. ` : '') +
    (year === '2026' ? 'The partial year uses a prorated budget.' : 'Each campaign closes on 31 December.'))
}
for (const r of anniversaries) {
  const row = document.createElement('tr')
  const head = document.createElement('th')
  head.className='text-left py-2'
  head.textContent=r.percent+'%'
  row.append(head)
  for (const s of [r.requested,r.openLocked,r.openFlex,r.capFlex]) {
    const cell = document.createElement('td')
    cell.textContent=fmt(Math.round(s))
    row.append(cell)
  }
  get('anniversary').append(row)
}
select('test').onchange = resetYears
select('budget').onchange = render
select('year').onchange = render
update()
resetYears()

const marginal = Object.values(DATABASE.consent)
  .flatMap(rows => rows.flatMap(([price,count])=>Array<number>(count).fill(price)))
  .sort((a,b)=>a-b)
const cost=[0]
for(const price of marginal) cost.push(cost[cost.length-1]+price)
const optimum=marginal.length
const maxPermissions=cost[optimum]
const permits=input('permits')
permits.max=String(maxPermissions)
function priceAt(n:number) {
  const budget=Math.min(maxPermissions, Math.max(0, Math.round(n)))
  permits.value=String(budget)
  let lo=0,hi=optimum
  while (lo<hi){
    const mid=Math.ceil((lo+hi)/2)
    if(cost[mid]<=budget) lo=mid
    else hi=mid-1
  }
  const late=cost[lo],early=lo-late
  put('extension-count',fmt(budget))
  put('best',fmt(lo))
  put('early',fmt(early)+' same day')
  put('deferred',fmt(late)+' later')
  get('early-bar').style.width=100*early/7200+'%'
  get('late-bar').style.width=100*late/7200+'%'
  if(lo===optimum) put('frontier-cost','The maximum takes at least '+fmt(late)+' extended shares. More permissions cannot raise this ceiling.')
  else {
    const more=cost[lo+1]-budget
    put('frontier-cost',fmt(budget-late)+' permissions left over. One more match needs '+fmt(more)+' more '+(more===1?'permission.':'permissions.'))
  }
}
button('keep-date').onclick=()=>priceAt(marginal.filter(v=>v===1).length)
button('one-short').onclick=()=>priceAt(cost[optimum-1])
button('every-match').onclick=()=>priceAt(maxPermissions)
permits.oninput=()=>priceAt(permits.valueAsNumber)
priceAt(permits.valueAsNumber)
const comparisons = ['Sonoma','Austin'].map(site=>{
  const rows=DATABASE.quarter.filter(q=>q.site===site)
  return site+' matched '+fmt(sum(rows.map(q=>q.ranked)))+' shares versus '+fmt(Math.round(sum(rows.map(q=>q.random))))+' with random permission.'
})
put('quarter-check','What if a quarter of the slots get permission? Rank them by their forecast risk of missing the first day. '+comparisons.join(' ')+' The forecast lost in Austin in 2020 and 2023. Comparisons use 100 random draws per year, a full calendar and the same budget for both methods at each site.')
button('save-cost').onclick=()=>download('relay-costs.json',new Blob([JSON.stringify({
  unit:'Individual shares with permission to move to a later day. Runs are [extra permissions per next match, number of matches].',
  relay:DATABASE.relay,consent:DATABASE.consent,quarter:DATABASE.quarter
})],{type:'application/json'}))

const route=DATABASE.relay
const historyDate=(index:number)=>new Date(Date.UTC(2023,0,index+1)).toLocaleDateString('en-GB',{
  timeZone:'UTC',day:'numeric',month:'short'
})
const moves=route.map(([pledged,before,after],index)=>{
  if(after-pledged<1 || after-pledged>6 || (index===0 ? before!==null : before!==route[index-1][2]))
    throw Error('Inconsistent assignment chain')
  const jump=document.createElement('button')
  jump.type='button'
  jump.textContent=String(index+1)
  jump.setAttribute('aria-label','Share '+(index+1)+' pledged on '+historyDate(pledged))
  jump.className='rounded py-2 text-sm font-bold bg-white/10 aria-pressed:bg-[#f7d170] aria-pressed:text-[#193f33]'
  jump.onclick=()=>showMove(index)
  get('route').append(jump)
  return jump
})
function showMove(index:number){
  const [pledged,before,after]=route[index]
  put('leg','Share '+(index+1)+' of '+route.length+' · Pledged on '+historyDate(pledged))
  const was=before===null?'It went unused.':('It had matched on '+historyDate(before)+'.')
  const last=index===route.length-1
  const outcome=last?' That fills the extra slot.':before!==null&&before!==pledged?' It already had permission to move.':''
  put('switch',was+' In the second schedule it matches on '+historyDate(after)+', '+(after-pledged)+' '+((after-pledged)===1?'day':'days')+' after its pledge.'+outcome)
  moves.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
  button('prev-move').disabled=index===0
  button('next-move').disabled=last
  button('prev-move').onclick=()=>showMove(index-1)
  button('next-move').onclick=()=>showMove(index+1)
}
showMove(0)
