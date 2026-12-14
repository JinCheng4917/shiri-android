// All date arithmetic uses civil dates so DST cannot introduce a fractional day.
const DAY=86400000, pad=n=>String(n).padStart(2,'0'), ymd=(y,m,d)=>y+'-'+pad(m)+'-'+pad(d)
function now(){const d=new Date();return ymd(d.getFullYear(),d.getMonth()+1,d.getDate())}
let today=now()
const dayNum=d=>Date.parse(d+'T00:00:00Z')/DAY, diff=(a,b=today)=>dayNum(a)-dayNum(b)
const add=(d,n)=>new Date((dayNum(d)+n)*DAY).toISOString().slice(0,10)
const parts=d=>d.split('-').map(Number), weekday=d=>new Date(dayNum(d)*DAY).getUTCDay()
const valid=d=>typeof d==='string'&&/^(19|20|21)\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(dayNum(d))&&add(d,0)===d
const clampDate=(y,m,d)=>ymd(y,m,Math.min(d,new Date(Date.UTC(y,m,0)).getUTCDate()))
function monthAdd(date,n){let [y,m,d]=parts(date),i=y*12+m-1+n;return clampDate(Math.floor(i/12),i%12+1,d)}
const lunarCache=new Map()
function lunar(d){
 if(!lunarCache.has(d))lunarCache.set(d,Solar.fromYmd(...parts(d)).getLunar())
 return lunarCache.get(d)
}
const cnDate=d=>lunar(d).getMonthInChinese()+'月'+lunar(d).getDayInChinese()
const lunarYears=new Map()
function lunarDay(y,m,d){
 if(!lunarYears.has(y))lunarYears.set(y,LunarYear.fromYear(y).getMonthsInYear())
 const months=lunarYears.get(y), month=months.find(i=>i.getMonth()===m)||months.find(i=>i.getMonth()===Math.abs(m))
 return Lunar.fromYmd(y,month.getMonth(),Math.min(month.getDayCount(),d)).getSolar().toYmd()
}
// First occurrence on or after "from", anchored to the original day each month.
function next(e,from=today){
 if(e.date>=from||e.repeat==='none')return e.date
 let [y,m,d]=parts(e.date),[fy,fm]=parts(from)
 if(e.repeat==='week')return add(e.date,Math.ceil(diff(from,e.date)/7)*7)
 if(e.repeat==='month'){
  const n=(fy-y)*12+fm-m,cur=monthAdd(e.date,n)
  return cur>=from?cur:monthAdd(e.date,n+1)
 }
 if(e.repeat==='lunar'){
  const l=lunar(e.date),yr=lunar(from).getYear(),f=v=>lunarDay(v,l.getMonth(),l.getDay())
  const cur=f(yr);return cur>=from?cur:f(yr+1)
 }
 let cur=clampDate(fy,m,d)
 return cur>=from?cur:clampDate(fy+1,m,d)
}
function occurrences(e,start,end){
 const days=[]
 for(let d=next(e,start);d>=start&&d<=end;d=next(e,add(d,1))){
  days.push(d);if(e.repeat==='none')break
 }
 return days
}
function count(e,day=next(e)){
 const delta=diff(day)
 return {day,delta,n:Math.abs(delta)+(delta<=0&&e.inclusive&&e.repeat==='none'?1:0)}
}
function alarms(events){
 const list=[]
 for(const e of events){
  if(e.archived||e.alert<0)continue
  let n=0
  for(let day=next(e);day>=today && n<({week:260,month:60,year:16,lunar:16,none:1}[e.repeat]);day=next(e,add(day,1))){
   const date=add(day,-e.alert)+'T'+e.time
   if(new Date(date).getTime()>Date.now())list.push({date,title:e.name,body:(e.alert?'还有 '+e.alert+' 天':'就是今天')+' · '+day.replaceAll('-','.')})
   n++
   if(e.repeat==='none')break
  }
 }
 return list.sort((a,b)=>a.date.localeCompare(b.date))
}
