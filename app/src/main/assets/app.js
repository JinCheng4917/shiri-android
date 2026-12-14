'use strict'
const $=q=>document.querySelector(q), native=window.Shiri, main=$('main'),layer=$('#layer')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const fmt=s=>s.replaceAll('-','.'), I=(i,w=22)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85" aria-hidden="true">${paths[i]}</svg>`
const logo=`<span class="brand"><svg viewBox="0 0 40 40" width="34" height="34"><rect x="2" y="5" width="36" height="33" rx="10" fill="#ff7463"/><path d="M12 3v6m16-6v6" stroke="#ff7463" stroke-width="5" stroke-linecap="round"/><path d="M20 31C1 20 15 11 20 18C25 11 39 20 20 31" fill="white"/></svg></span>`
const colors=['ffe8ee','e4f2ff','fff0d9','fff1df','ffe8ed','ffebe2','e5f5e8','f3eaff','ffeff4','e4f6ef','fff0e0','e5edff','fff4d9','edf7da','e7efff','ffe6da']
const badge=i=>`<span class="badge" style="--tile:#${colors[i]}"><img alt="" src="s${i}.webp"></span>`
const icon=(a,i,label,c='',w=22)=>`<button class="ic ${c}" data-a="${a}" aria-label="${label}">${I(i,w)}</button>`
const btn=(a,s,c='primary full',i)=>`<button data-a="${a}" class="btn ${c}">${i?I(i,18):''}${s}</button>`
const link=(a,i,s,v='')=>`<button class="link" data-a="${a}">${I(i,20)}<span>${s}</span><small>${v}</small>${I('chevron-right',17)}</button>`
const field=(t,s)=>`<label class="field"><span>${t}</span>${s}</label>`
const options=(obj,v)=>Object.entries(obj).map(([key,label])=>`<option value="${esc(key)}" ${String(v)===key?'selected':''}>${esc(label)}</option>`).join('')
const dateInput=(id,v)=>`<input aria-label="日期" type="date" id="${id}" value="${v}" min="1900-01-01" max="2199-12-31">`
const toggle=(id,v)=>`<input id="${id}" class="check" type="checkbox" ${v?'checked':''}>`
const repeats={none:'不重复',week:'每周',month:'每月',year:'每年 · 公历',lunar:'每年 · 农历'}
const leads={'-1':'不提醒',0:'当天',1:'提前 1 天',3:'提前 3 天',7:'提前 1 周',14:'提前 2 周'}
const baseCats=['纪念日','生日','旅行','节日','生活','学习','工作']
const defaults={repeat:'none',alert:-1,time:'09:00',note:'',pin:false,archived:false,inclusive:false,photo:''}
function demo(){
 const make=(name,date,icon,cover,cat,pin=false,repeat='none')=>({...defaults,id:'d'+icon,name,date,icon,cover,cat:baseCats[cat],pin,repeat,demo:true})
 return [make('我们在一起',add(today,-520),4,0,0,true),make('妈妈的生日',add(today,5),0,1,1,true,'year'),make('去大理旅行',add(today,12),1,2,2,true),make('元旦',parts(today)[0]+'-01-01',3,1,3,false,'year'),make('旺财到家',add(today,-128),2,3,4),make('第一次登山',add(today,-286),6,3,4),make('毕业纪念日',add(today,-782),11,2,0)]
}
const key='shiri.v1'
let db,storageError=false
try{const raw=native?native.load():localStorage.getItem(key);db=raw?JSON.parse(raw):null}catch{storageError=true}
const fresh=!db
if(!db)db={version:1,events:demo(),cats:[...baseCats],sort:'near',theme:'auto',widget:''}
let page=0,tab=0,cat='',slide=0,chosen=today,draft=null,timer,backFn=null,query='',clicked=null
const live=()=>db.events.filter(e=>!e.archived)
const get=id=>db.events.find(e=>e.id===id)
const featured=()=>{let pinned=live().filter(e=>e.pin);return pinned.length?pinned:sorted(live()).slice(0,1)}
const widgetEvent=()=>live().find(e=>e.id===db.widget)||featured()[0]
function deviceSync(){
 if(!native)return
 const e=widgetEvent()
 const widget=e?{...e,note:'',dates:e.repeat==='none'?[e.date]:occurrences(e,today,add(today,365*8)),first:next(e)}:{}
 native.sync(JSON.stringify(widget),JSON.stringify(alarms(live())))
}
function commit(){
 if(storageError){toast('数据读取失败，请先备份，避免覆盖');return false}
 try{
 const raw=JSON.stringify(db)
 if(native){if(!native.save(raw))throw Error()}else localStorage.setItem(key,raw)
 }catch{toast('本地空间不足，修改未保存，请减少照片或导出备份');return false}
 try{deviceSync()}catch{toast('已保存，桌面或提醒同步失败')}
 return true
}
function change(fn){
 const old=JSON.stringify(db);fn()
 if(!commit()){db=JSON.parse(old);return false}
 return true
}
function toast(s){clearTimeout(timer);$('#toast').textContent=s;timer=setTimeout(()=>$('#toast').textContent='',2800)}
function sheet(title,html,back=null){
 backFn=back
 layer.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2>${icon('close','x','关闭','',19)}</header>${html}</section>`
 document.body.style.overflow='hidden'
}
function closeSheet(){layer.innerHTML='';backFn=null;document.body.style.overflow=''}
function back(){if(closeChoice())return true;if(backFn)backFn();else if(layer.innerHTML)closeSheet();else if(page!==0)goto(0);else return false;return true}
function confirmAction(title,msg,fn,returnTo){
 clicked=fn;sheet(title,`<div class="box pad note">${esc(msg)}</div><div class="row">${btn('close','取消','grow')}${btn('confirm','确定','primary grow')}</div>`,returnTo)
}
function sorted(ar){
 return ar.map(e=>[e,count(e).delta]).sort(([a,x],[b,y])=>db.sort==='new'?db.events.indexOf(a)-db.events.indexOf(b):db.sort==='date'?a.date.localeCompare(b.date):db.sort==='name'?a.name.localeCompare(b.name,'zh'): (x<0)-(y<0)||Math.abs(x)-Math.abs(y)).map(x=>x[0])
}
function row(e,date=next(e)){
 const {day,delta,n}=count(e,date)
 return `<button class="item" data-a="detail:${e.id}">${badge(e.icon)}<div class="grow"><span class="cut label">${esc(e.name)}</span>
 <div class="row date sub">${fmt(day)}${e.repeat!=='none'?I('repeat-2',14):''}${e.alert>=0?I('bell',13):''}</div></div>
 <div class="num ${delta<0?'past':''}">${n===0?'<b class="zero">今天</b>':(delta>0?'还有':e.inclusive?'第':'已过')+'<b>'+n+'</b>天'}</div></button>`
}
function feature(e,interactive=false){
 const {day,n,delta}=count(e)
 return `<div class="feature ${e.photo?'photo':''}" ${interactive?'role="button" tabindex="0" data-a="detail:'+e.id+'"':''}>
 <img src="${e.photo||e.cover+'.webp'}" alt=""><div class="heroText">
 <div class="heroName row"><span class="cut">${esc(e.name)}</span>${e.icon===4?'<svg width="18" height="18" viewBox="0 0 20 20"><path fill="#fc7761" d="M10 18C-8 7 4 -3 10 5C16 -3 28 7 10 18"/></svg>':''}</div>
 <div class="hCount">${n===0?'<b style="font-size:38px;line-height:1.55">就是今天</b>':(delta>0?'还有':e.inclusive?'第':'已经')+'<b style="'+(n>9999?'font-size:38px':'')+'">'+n+'</b>天'}</div>
 <div class="row hDate">${I('calendar-days',15)}${fmt(day)}${delta<0?' 起':''}</div></div>
 ${interactive?icon('pin:'+e.id,e.pin?'pin':'pin-off',e.pin?'取消置顶':'置顶','pin',16):''}</div>`
}
function homeHero(){
 const list=featured();if(slide>=list.length)slide=0
 return list.length?feature(list[slide],true)+`<div class="dots">${list.length>1?list.map((e,i)=>`<button data-a="slide:${i}" aria-label="第 ${i+1} 张" class="${i===slide?'on':''}"><i></i></button>`).join(''):''}</div>`:''
}
function empty(msg='还没有纪念日',a='new',action='添加纪念日'){return `<div class="empty">${badge(13)}${msg}${a?btn(a,action,'onTint','plus'):''}</div>`}
function home(){
 const list=sorted(live().filter(e=>(!cat||e.cat===cat)&&(!tab||(tab===1?next(e)>=today:next(e)<today))))
 return `<header><h1 class="title">${logo}拾日</h1><div class="row">${icon('search','search','搜索','',24)}${icon('notices','bell','提醒中心',live().some(e=>e.alert<0&&diff(next(e))>=0&&diff(next(e))<=7)?'notice':'',23)}</div></header>
 <div id="hero">${homeHero()}</div><section class="filters">${['全部','即将到来','已过去'].map((s,i)=>`<button class="${i===tab?'on':''}" data-a="tab:${i}">${s}</button>`).join('')}${icon('sort','sliders-horizontal','排序与分类',cat||db.sort!=='near'?'active':'',20)}</section>
 ${cat?`<button class="chip on" style="margin-bottom:14px" data-a="clearFilter">${esc(cat)} ${I('x',14)}</button>`:''}
 ${list.map(e=>row(e)).join('')||empty(cat||tab?'没有符合条件的记录':undefined)}
 ${db.events.some(e=>e.demo)?'<button class="sub full mt" data-a="clean">包含示例纪念日 · 清除示例</button>':''}`
}
function theme(){
 let dark=db.theme==='dark'||(db.theme==='auto'&&(native&&native.isDark?native.isDark():matchMedia('(prefers-color-scheme:dark)').matches))
 document.documentElement.classList.toggle('dark',dark)
 if(native)native.appearance(dark)
}
function render(){
 theme()
 main.innerHTML=[home,calendar,tools,settings][page]()
 $('nav').innerHTML=[['纪念日','calendar-heart'],['日历','calendar-days'],['工具','layout-grid'],['我的','user-round']].map(([s,i],k)=>(k===2?icon('new','plus','添加纪念日','add',30):'')+`<button class="${page===k?'on':''}" data-a="goto:${k}">${I(i,23)}${s}</button>`).join('')
}
function goto(k){closeSheet();page=k;render();window.scrollTo(0,0)}
function sortSheet(){
 const chips=(values,active,a)=>`<div class="group">${values.map(([k,s])=>`<button class="chip ${String(active)===k?'on':''}" data-a="${a}:${k}">${esc(s)}</button>`).join('')}</div>`
 sheet('排序与分类',`<div class="box pad"><h3>排序方式</h3>${chips(Object.entries({near:'离今天最近',new:'最近添加',date:'起始日期',name:'名称'}),db.sort,'order')}<h3>分类</h3>${chips(['全部分类',...db.cats].map((s,i)=>[String(i),s]),db.cats.indexOf(cat)+1,'cat')}</div>${btn('close','完成')}`)
}
function search(){
 sheet('搜索纪念日',`<label class="row search">${I('search',20)}<input id="q" class="grow" maxlength="80" placeholder="名称、分类、备注或日期" value="${esc(query)}"></label><div id="hits"></div>`)
 const q=$('#q')
 q.oninput=()=>{query=q.value;$('#hits').innerHTML=sorted(live().filter(e=>[e.name,e.cat,e.note,e.date,fmt(e.date),next(e)].join(' ').toLowerCase().includes(query.trim().toLowerCase()))).map(e=>row(e)).join('')||empty('没有找到相关纪念日','')}
 q.oninput();q.focus()
}
function notices(){
 const due=live().filter(e=>diff(next(e))>=0&&diff(next(e))<=7), planned=alarms(live())
 sheet('提醒中心',`${native&&!native.enabled()?'<div class="box">'+link('allow','bell-ring','开启系统通知')+'</div>':''}
 <h3>未来 7 天</h3>${sorted(due).map(e=>row(e)).join('')||'<div class="box sub">这周暂无纪念日</div>'}
 <h3>提醒计划</h3><div class="box pad">${planned.slice(0,20).map(a=>`<div class="field"><b class="cut grow">${esc(a.title)}</b><small>${a.date.replace('T',' ')}</small></div>`).join('')||'<p class="sub">在纪念日的编辑页设置提醒时间。</p>'}</div><p class="sub">${native?'系统省电策略可能延迟提醒。请允许通知和后台运行。':'浏览器版请在详情页导出日历文件，并导入系统日历以接收提醒。'}</p>`)
}
function detail(id){
 const e=get(id);if(!e)return closeSheet()
 const {day,delta}=count(e), elapsed=diff(today,e.date)
 const mile=[100,200,365,500,520,666,730,888,999,1000,1314,2000,3000,5000,10000,20000,30000,50000].find(n=>n>elapsed+(e.inclusive?1:0))
 const pair=(k,v)=>field(k,`<span class="sub">${v}</span>`)
 sheet('纪念日详情',`${feature(e)}<div class="row" style="margin-bottom:14px">${btn('edit:'+id,'编辑','grow onTint','pencil')}${btn('poster:'+id,'保存','grow onTint','image-down')}${btn('share:'+id,'分享','primary grow','share-2')}</div>
 <div class="box"><div class="row" style="padding:10px 0">${badge(e.icon)}<strong class="note grow">${esc(e.name)}</strong><small>${esc(e.cat)}</small></div>
 ${pair('起始日期',fmt(e.date)+' · 农历'+cnDate(e.date))}${pair('重复',repeats[e.repeat])}
 ${e.repeat!=='none'&&elapsed>=0?pair('从起始日算起',elapsed+' 天'):''}
 ${pair('提醒',leads[e.alert]+(e.alert>=0?' '+e.time:''))}${e.note?'<div class="note sub" style="padding:10px 0">'+esc(e.note)+'</div>':''}</div>
 ${mile&&elapsed>=0?`<div class="box">${link('mile:'+id,'sparkles','第 '+mile+' 天',fmt(add(e.date,mile-(e.inclusive?1:0))))}</div>`:''}
 <div class="box">${!e.archived?link('pin:'+id,e.pin?'pin-off':'pin',e.pin?'取消置顶':'置顶到首页')+(native?link('choose:'+id,'layout-grid','设为桌面小组件'):link('ics:'+id,'calendar-plus-2','导出下次日历事件')):''}
 ${link('archive:'+id,e.archived?'archive-restore':'archive',e.archived?'恢复到首页':'归档纪念日') }
 ${link('delete:'+id,'trash-2','<span class="danger">删除纪念日</span>')}</div>`)
}
function edit(e=null,day=chosen){
 draft=e?{...e}:{...defaults,id:'u'+Date.now(),name:'',date:day,icon:4,cat:cat||db.cats[0],cover:0,pin:!live().some(e=>!e.demo)}
 const d=draft
 sheet(e?'编辑纪念日':'新建纪念日',`<div class="box pad"><div class="row">${badge(d.icon)}<input class="biginput grow" id="name" placeholder="给这个日子起个名字" value="${esc(d.name)}" maxlength="40" autocomplete="off"></div>
 <div class="stickers"></div></div>
 <div class="box">${field('日期',dateInput('when',d.date))}<div id="luna" class="sub" style="text-align:right;margin:-3px 0 9px"></div>
 ${field('重复',`<select id="repeat">${options(repeats,d.repeat)}</select>`)}
 <div id="rule" class="sub"></div><div id="incl">${field('起始日算作第 1 天',toggle('inclusive',d.inclusive))}</div>
 ${field('分类',`<select id="category">${options(Object.fromEntries(db.cats.map(s=>[s,s])),d.cat)}</select>`)}
 ${field('首页置顶',toggle('pin',d.pin))}</div>
 <div class="box">${field('提醒',`<select id="alert">${options(leads,d.alert)}</select>`)}
 <div id="timeRow">${field('时间',`<input type="time" id="time" value="${d.time}">`)}</div></div>
 <div class="box pad"><div class="row between" style="margin-bottom:12px"><b>卡片封面</b><button data-a="photo" class="sub row">${I('images',17)}选择照片</button></div><div class="covers"></div>
 <textarea class="mt" id="note" placeholder="写下这一天的故事…" rows="2" maxlength="1200">${esc(d.note)}</textarea></div>
 <div class="actions">${btn('save','保存纪念日')}</div>`,e?()=>detail(e.id):null)
 function preview(){
  const when=$('#when').value,r=$('#repeat').value
  $('#incl').hidden=r!=='none'
  $('#luna').textContent=valid(when)?'农历'+cnDate(when)+' · 星期'+'日一二三四五六'[weekday(when)]:'请选择有效日期'
  $('#rule').textContent=r==='lunar'?'选择对应的公历日期，今后按农历重复。无对应闰月时按同名月份，缺少当日时取月末。':''
  $('#timeRow').hidden=Number($('#alert').value)<0
 }
 for(let id of ['when','repeat','alert'])$('#'+id).onchange=preview
 preview();drawPickers()
}
function drawPickers(){
 $('.stickers').innerHTML=colors.map((c,i)=>`<button aria-label="图标 ${i+1}" class="${i===draft.icon?'selected':''}" data-a="sticker:${i}" style="border-radius:11px">${badge(i)}</button>`).join('')
 $('.covers').innerHTML=[0,1,2,3,...(draft.photo?[4]:[])].map(i=>`<button aria-label="封面 ${i+1}" class="${(draft.photo?4:draft.cover)===i?'selected':''}" data-a="cover:${i}" style="background-image:url('${i===4?draft.photo:i+'.webp'}')"></button>`).join('')
 $('.biginput').previousElementSibling.outerHTML=badge(draft.icon)
}
function save(){
 const e={...draft,demo:false,name:$('#name').value.trim(),date:$('#when').value,cat:$('#category').value,repeat:$('#repeat').value,alert:+$('#alert').value,time:$('#time').value||'09:00',note:$('#note').value.trim(),pin:$('#pin').checked,inclusive:$('#repeat').value==='none'&&$('#inclusive').checked}
 if(!e.name){$('#name').focus();return toast('请输入纪念日名称')}
 if(!valid(e.date))return toast('日期范围为 1900 至 2199 年')
 if(e.alert>=0&&!e.archived&&e.repeat==='none'&&!alarms([e]).length)return toast('提醒时间已过，请更改日期或选择不提醒')
 const previous=get(e.id)
 if(!change(()=>{if(previous)Object.assign(previous,e);else db.events.unshift(e)}))return
 if(e.alert>=0&&native&&!native.enabled())native.request()
 tab=0;cat='';slide=Math.max(0,featured().findIndex(x=>x.id===e.id))
 if(page===1)chosen=next(e)
 closeSheet();render()
 if(page!==1&&!e.archived&&!e.pin)detail(e.id)
 else if(e.pin)window.scrollTo(0,0)
 toast(e.alert>=0&&!native?'已保存，可在详情中导出日历提醒':'纪念日已保存')
}
function calendar(){
 const [y,m]=parts(chosen),start=ymd(y,m,1),end=add(monthAdd(start,1),-1)
 const occ=live().flatMap(e=>occurrences(e,start,end).map(day=>({e,day}))).sort((a,b)=>a.day.localeCompare(b.day))
 const days=new Set(occ.map(x=>x.day))
 const cells=Array.from({length:parts(end)[2]},(_,i)=>{
 const d=add(start,i),l=lunar(d)
 return `<button data-a="day:${d}" class="cell ${chosen===d?'sel':d===today?'danger onTint':''}">${i+1}<small>${l.getDay()===1?l.getMonthInChinese()+'月':l.getDayInChinese()}</small>${days.has(d)?'<i></i>':''}</button>`
 }).join('')
 const list=occ.filter(x=>x.day===chosen)
 return `<header><h1>日历</h1><button class="chip on" data-a="day:${today}">今天</button></header>
 <div class="box calendar"><div class="row between">${icon('month:-1','chevron-left','上个月')}<h2>${y} 年 ${m} 月</h2>${icon('month:1','chevron-right','下个月')}</div>
 <div class="cal">${[...'一二三四五六日'].map(w=>'<span class="sub">'+w+'</span>').join('')}${'<div></div>'.repeat((weekday(start)+6)%7)}${cells}</div></div>
 <div class="row between"><h3>${m} 月 ${parts(chosen)[2]} 日 · 农历${cnDate(chosen)}</h3>${icon('new','plus','添加到这一天','onTint',19)}</div>
 ${list.map(x=>row(x.e,x.day)).join('')||'<div class="box sub">这一天还没有记录</div>'}
 <h3>本月纪念日 · ${occ.length}</h3>${occ.map(x=>row(x.e,x.day)).join('')||empty('本月暂无纪念日')}`
}
function tools(){
 const actions=[['days',12,'相隔几天','计算两个日期的间隔'],['after',13,'日期推算','向前或向后数天数'],['mile',5,'里程碑','纪念第 100、520 天'],['holidays',15,'节日倒数','添加常用节日']]
 return `<header><h1>日期工具</h1></header><div class="toolgrid">${actions.map(([a,i,t,s])=>`<button data-a="${a}" class="tool box">${badge(i)}<strong>${t}</strong><small>${s}</small></button>`).join('')}</div>
 <h3>接下来 30 天</h3>${sorted(live().filter(e=>next(e)>=today&&diff(next(e))<=30)).map(e=>row(e)).join('')||empty('近期没有安排')}`
}
function calc(a,id){
 const e=get(id),start=e?e.date:today
 sheet({days:'相隔几天',after:'日期推算',mile:'里程碑'}[a],`<div class="box">${field('起始日期',dateInput('start',start))}
 ${a==='days'?field('结束日期',dateInput('end',add(today,100))):a==='after'?field('方向','<select id="dir"><option value="1">往后</option><option value="-1">往前</option></select>')+field('天数','<input type="number" id="days" min="0" max="99999" value="100">'):field('起始日算作第 1 天',toggle('fromOne',e&&e.inclusive))}
 <div id="result"></div></div>`,e?()=>detail(id):null)
 function run(){
 const s=$('#start').value,r=$('#result')
 r.innerHTML='<p class="sub">请检查日期或天数</p>'
 if(!valid(s))return
 if(a==='days'){
 const end=$('#end').value;if(!valid(end))return
 const n=Math.abs(diff(end,s));r.innerHTML=`<div class="calc">${n} 天</div><p class="center sub" style="padding-bottom:16px">${Math.floor(n/7)} 周 ${n%7} 天 · 含首尾共 ${n+1} 天</p>`
 }else if(a==='after'){
 const value=$('#days').value;if(!/^\d{1,5}$/.test(value))return
 const d=add(s,Number(value)*$('#dir').value);if(valid(d))r.innerHTML=`<div class="calc">${fmt(d)}</div>${btn('new:'+d,'记录这一天','full onTint')}`
 }else r.innerHTML=[100,200,365,500,520,666,888,999,1000,1314,2000,3000,5000,10000,20000].map(n=>{
 let d=add(s,n-Number($('#fromOne').checked))
 return valid(d)?link('new:'+d,'sparkles','第 '+n+' 天',fmt(d)):''}).join('')
 }
 $('.sheet').oninput=run;run()
}
function holidays(){
 const list=[['元旦','01-01'],['情人节','02-14'],['劳动节','05-01'],['儿童节','06-01'],['国庆节','10-01'],['圣诞节','12-25'],['春节','01-01',1],['元宵节','01-15',1],['端午节','05-05',1],['七夕','07-07',1],['中秋节','08-15',1],['重阳节','09-09',1]].map(([name,md,l])=>{
 const date=l?lunarDay(2020,...md.split('-').map(Number)):'2020-'+md
 return {name,date,repeat:l?'lunar':'year',icon:l?15:3,cover:1,cat:'节日'}
 }).sort((a,b)=>next(a).localeCompare(next(b)))
 sheet('节日倒数',`<p class="sub" style="margin-bottom:12px">点选节日，添加每年重复的纪念日</p>${list.map((e,i)=>row({...e,id:'h'+i}).replace('detail:h','holiday:')).join('')}`)
 holidayList=list
}
let holidayList=[]
function settings(){
 const list=live()
 const rowItem=(action,i,title,sub='',tone='rose')=>`<button class="link optionRow" data-a="${action}"><i class="tone ${tone}">${I(i,18)}</i><span>${title}</span><small>${sub}</small>${I('chevron-right',16)}</button>`
 const themes=[['auto','跟随系统'],['light','浅色'],['dark','深色']]
 return `<section class="profile"><header><h1>我的</h1>${logo}</header>
 <div class="profileArt"><div class="counters">${[['纪念日',list.length,'allEvents'],['已置顶',list.filter(e=>e.pin).length,'pinned'],['提醒',list.filter(e=>e.alert>=0).length,'notices']].map(([s,n,a])=>`<button data-a="${a}"><strong>${n}</strong><span>${s}</span></button>`).join('')}</div></div>
 ${native?`<button data-a="widgets" class="shortcut box"><span class="tinyCard"><i></i></span><span class="grow"><b>桌面小组件</b><small class="cut">${db.widget&&get(db.widget)?esc(get(db.widget).name):'跟随首页'} · 两种尺寸</small></span><span class="go">设置 ${I('chevron-right',14)}</span></button>`:''}
 <div class="appearance box"><b>外观</b><div class="appearGrid" role="radiogroup" aria-label="外观">${themes.map(([v,s])=>`<button role="radio" aria-checked="${v===db.theme}" data-a="skin:${v}" class="swatch sw-${v}"><span class="sample"><span class="scene"></span><i></i><i></i>${v===db.theme?'<em>'+I('check',12)+'</em>':''}</span>${s}</button>`).join('')}</div></div>
 <div class="box groupbox">
 ${rowItem('cats','tags','分类管理',db.cats.length+' 个','sky')}${rowItem('archives','archive','已归档',db.events.length-list.length+' 条','sand')}
 ${rowItem('notices','bell','提醒中心','', 'rose')}</div>
 <div class="box groupbox">${rowItem('backup','file-down','导出备份','JSON','mint')}${rowItem('restore','file-up','恢复备份','','sky')}${db.events.some(e=>e.demo)?rowItem('clean','trash-2','清除示例纪念日'):''}</div>
 <div class="sub center">拾日 1.1 · 数据仅保存在本机</div><p class="sub center">卸载或换机前，请先导出备份</p></section>`
}
let styleChoice='wide',pinWaiting=false,pinStart=0,pinTimeout=null,pinStyle='wide'
function statusInfo(){
 try{return JSON.parse(native.widgetStatus())}catch{return {}}
}
function widgetResult(code){
 const result=$('#pinMessage')
 if(!result)return
 const hints={manual:'当前桌面不支持直接添加，请按下方步骤操作。',declined:'桌面未接受请求，请从「安卓小部件」手动添加。',waiting:'请在桌面弹窗中确认添加。',failed:'系统无法打开添加窗口，请尝试手动添加。',timeout:'尚未检测到新增组件。没有弹窗时，请按下方步骤添加。',done:'桌面已添加新组件。',rescan:'已请求系统重新识别，稍后请再查看组件列表。'}
 result.textContent=hints[code]||''
 result.hidden=!result.textContent
 result.classList.toggle('ok',code==='done')
 pinWaiting=code==='waiting'
 clearTimeout(pinTimeout)
 if(pinWaiting)pinTimeout=setTimeout(()=>{checkWidget();if(pinWaiting)widgetResult('timeout')},5000)
 if(!pinWaiting&&code!=='done')$('#guide').open=true
}
function checkWidget(){
 const box=$('#widgetInfo');if(!box)return
 let s=statusInfo()
 let available=[s.wide?'4×2':'',s.small?'2×2':''].filter(Boolean)
 let sum=Number(s.wideCount||0)+Number(s.smallCount||0)
 const description=s.wide===undefined?'暂时无法读取组件状态':available.length?'系统已识别 '+available.join('、'):'系统尚未识别拾日组件'
 box.innerHTML=`<div class="row between"><span>${description}</span><b>已添加 ${sum} 个</b></div><div class="sub">${s.home==='com.miui.home'?'小米系统桌面 · ':''}${s.supports===true?'桌面支持应用内请求':s.supports===false?'请从桌面手动添加':'可尝试手动添加'}</div>`
 if(pinWaiting&&Number(s[pinStyle+'Count'])>pinStart)widgetResult('done')
}
function requestWidget(){
 const s=statusInfo()
 pinStyle=styleChoice
 pinStart=Number(s[pinStyle+'Count']||0)
 widgetResult('waiting')
 try{native.pinWidget(styleChoice)}catch{widgetResult('failed')}
}
function widgets(){
 pinWaiting=false;clearTimeout(pinTimeout)
 const w=widgetEvent(),small=styleChoice==='small',d=w?count(w):null
 const text=d?(d.n?(d.delta>0?'还有 ':w.inclusive?'第 ':'已经 ')+d.n+' 天':'就是今天'):'点击添加纪念日'
 const preview=small?`<div class="squareCard"><b class="cut">${w?esc(w.name):'拾日'}</b><strong>${text}</strong><small>${d?fmt(d.day):''}</small></div>`:w?feature(w):`<div class="squareCard">点击添加纪念日</div>`
 sheet('桌面小组件',`<div class="widgetPreview">${preview}</div>
 <div class="sizeTabs">${[['wide','插画 4×2'],['small','简约 2×2']].map(([k,v])=>`<button data-a="widgetSize:${k}" class="${k===styleChoice?'picked':''}">${v}</button>`).join('')}</div>
 ${btn('addWidget','添加到桌面','primary full','plus')}
 <div id="pinMessage" role="status" hidden></div>
 <details id="guide" class="guide box pad"><summary>小米手机如何手动添加？</summary>
 <ol><li>回到桌面，用两指向内捏合，点「小部件」。</li><li>点右上角搜索图标，进入「安卓小部件」列表。</li><li>找到「拾日」，长按「${small?'简约':'插画'}」拖到空白位置。</li></ol>
 <div class="row">${btn('rescan','刷新组件','grow onTint','rotate-ccw')}${btn('goHome','回到桌面','grow onTint','house')}</div></details>
 <div class="box pad" id="widgetInfo"></div>
 <h3>显示内容</h3><div class="box choices">${link('choose:',!db.widget?'circle-check':'pin','跟随首页第一张卡片') }${live().map(e=>link('choose:'+e.id,e.id===db.widget?'circle-check':'calendar-heart',esc(e.name))).join('')}</div>`)
 checkWidget()
 const s=statusInfo()
 if(s.supports===false||s[styleChoice]===false)$('#guide').open=true
}
function closeChoice(){
 const overlay=$('#choiceLayer')
 if(!overlay)return false
 overlay.remove();return true
}
function showChoice(select){
 const name=select.closest('label').querySelector('span').textContent
 closeChoice();const overlay=document.createElement('div');overlay.id='choiceLayer'
 overlay.innerHTML=`<section class="sheet picker" role="dialog" aria-modal="true"><header><h2>${esc(name)}</h2>${icon('dismiss','x','关闭','',18)}</header><div class="box choices">${Array.from(select.options).map((opt,k)=>`<button class="link ${opt.selected?'checked':''}" data-opt="${k}"><span>${esc(opt.text)}</span>${opt.selected?I('check',20):''}</button>`).join('')}</div></section>`
 document.body.appendChild(overlay)
 overlay.onclick=ev=>{
 ev.stopPropagation()
 const t=ev.target.closest('[data-opt]')
 if(t){
 select.selectedIndex=Number(t.dataset.opt)
 select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}))
 }
 if(t||ev.target===overlay||ev.target.closest('[data-a=dismiss]'))closeChoice()
 }
}
document.addEventListener('mousedown',ev=>{if(ev.target.matches('select'))ev.preventDefault()},true)
document.addEventListener('click',ev=>{
 const field=ev.target.closest('label.field')
 const select=field&&field.querySelector('select')
 if(select){ev.preventDefault();ev.stopPropagation();showChoice(select)}
},true)

function categories(){
 sheet('分类管理',`<div class="box"><label class="field"><input style="text-align:left;text-align-last:left" id="newcat" maxlength="12" placeholder="新分类名称">${btn('addCat','添加','onTint')}</label></div><div class="box">${db.cats.map((c,i)=>`<div class="field"><span>${esc(c)}</span><small class="grow">${db.events.filter(e=>e.cat===c).length} 条</small>${i>=baseCats.length?icon('rmcat:'+i,'trash-2','删除分类','danger',17):''}</div>`).join('')}</div>`)
}
function archives(){const list=db.events.filter(e=>e.archived);sheet('已归档',list.map(e=>row(e)).join('')||empty('还没有归档记录',''))}
function filePick(type){
 const input=$('#file');input.accept=type==='photo'?'image/*':'.json,application/json';input.value=''
 input.onchange=async()=>{
 const file=input.files[0];if(!file)return
 try{
 if(file.size>30*1024*1024)throw Error()
 if(type==='photo'){
 const img=new Image(),url=URL.createObjectURL(file)
 try{img.src=url;await img.decode()
 const c=document.createElement('canvas');c.width=1080;c.height=540
 const scale=Math.max(c.width/img.width,c.height/img.height)
 c.getContext('2d').drawImage(img,(1080-img.width*scale)/2,(540-img.height*scale)/2,img.width*scale,img.height*scale)
 draft.photo=c.toDataURL('image/jpeg',.78);drawPickers()
 }finally{URL.revokeObjectURL(url)}
 }else{
 let data=JSON.parse(await file.text());if(!validate(data))throw Error()
 confirmAction('恢复备份','将用备份中的 '+data.events.length+' 条记录替换当前全部记录和设置。建议先导出当前备份。',()=>{if(change(()=>db=data)){cat='';tab=slide=0;goto(0);toast('已恢复备份')}})
 }
 }catch{toast('文件无效或超过 30 MB，请重新选择')}
 };input.click()
}
function validate(d){
 if(!d||d.version!==1||!Array.isArray(d.cats)||!d.cats.every(s=>typeof s==='string'&&s.trim()&&s.length<=12)||!baseCats.every((s,i)=>d.cats[i]===s)||!['light','auto','dark'].includes(d.theme)||!['near','date','new','name'].includes(d.sort)||!Array.isArray(d.events)||d.events.length>3000||new Set(d.events.map(e=>e.id)).size!==d.events.length)return false
 return d.events.every(e=>typeof e.id==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(e.id)&&valid(e.date)&&typeof e.name==='string'&&e.name.trim()&&e.name.length<=40&&typeof e.note==='string'&&e.note.length<=1200&&d.cats.includes(e.cat)&&Object.keys(repeats).includes(e.repeat)&&Number.isInteger(e.icon)&&colors[e.icon]&&[0,1,2,3].includes(e.cover)&&Number.isInteger(e.alert)&&leads[e.alert]&&typeof e.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)&&typeof e.photo==='string'&&(!e.photo||/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(e.photo))&&[e.pin,e.archived,e.inclusive].every(v=>typeof v==='boolean'))
}
function download(name,mime,data){
 if(native)return native.exportFile(name,mime,data)
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([data],{type:mime}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function ics(e){
 const day=next(e),d=day.replaceAll('-',''),ts=new Date().toISOString().replace(/[-:]|\.\d{3}/g,'')
 const title=e.name.replace(/([\\;,])/g,'\\$1').replace(/[\n\r]/g,' ')
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Shiri//CN','BEGIN:VEVENT','UID:'+e.id+d+'@shiri.local','DTSTAMP:'+ts,'SUMMARY:'+title]
 if(e.alert>=0)lines.push('DTSTART:'+d+'T'+e.time.replace(':','')+'00','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+title,'TRIGGER:'+(e.alert?'-P'+e.alert+'D':'PT0M'),'END:VALARM')
 else lines.push('DTSTART;VALUE=DATE:'+d,'DTEND;VALUE=DATE:'+add(day,1).replaceAll('-',''))
 download('拾日-'+day+'.ics','text/calendar',[...lines,'END:VEVENT','END:VCALENDAR',''].join('\r\n'))
}
async function poster(e,share){
 try{
 const c=document.createElement('canvas');c.width=1200;c.height=900
 const ctx=c.getContext('2d'),img=new Image();img.src=e.photo||e.cover+'.webp';await img.decode()
 const {day,n,delta}=count(e)
 ctx.fillStyle='#fffbf6';ctx.fillRect(0,0,1200,900)
 const scale=Math.max(1200/img.width,540/img.height)
 ctx.save();ctx.beginPath();ctx.rect(0,0,1200,540);ctx.clip()
 ctx.drawImage(img,(1200-img.width*scale)/2,(540-img.height*scale)/2,img.width*scale,img.height*scale);ctx.restore()
 if(e.photo){let g=ctx.createLinearGradient(0,0,960,0);g.addColorStop(0,'#fff6eb');g.addColorStop(1,'#fff6eb00');ctx.fillStyle=g;ctx.fillRect(0,0,1200,540)}
 ctx.fillStyle='#482e26';ctx.font='bold 58px sans-serif'
 ctx.fillText(!n?'就是今天':delta>0?'还有':e.inclusive?'第':'已经',82,180)
 if(n){ctx.font='bold 152px sans-serif';ctx.fillText(n,72,365,453);const w=Math.min(ctx.measureText(n).width,453);ctx.font='bold 49px sans-serif';ctx.fillText('天',92+w,360)}
 ctx.font='bold 57px sans-serif'
 const name=Array.from(e.name)
 if(name.length<=17)ctx.fillText(e.name,76,689,1048)
 else{ctx.font='bold 46px sans-serif';ctx.fillText(name.slice(0,21).join(''),76,644,1048);ctx.fillText(name.slice(21).join(''),76,709,1048)}
 ctx.font='38px sans-serif';ctx.fillStyle='#866e61';ctx.fillText(fmt(day)+'  ·  星期'+'日一二三四五六'[weekday(day)],78,808)
 ctx.fillStyle='#ee725d';ctx.font='bold 39px sans-serif';ctx.fillText('♥ 拾日',976,808)
 const nameFile='拾日-'+today+'-'+String(Date.now()).slice(-5)+'.jpg'
 if(native){const bytes=c.toDataURL('image/jpeg',.94).split(',')[1];if(share)native.share(bytes);else native.exportFile(nameFile,'image/jpeg',bytes);return}
 const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.94)),file=new File([blob],nameFile,{type:blob.type})
 if(share&&navigator.canShare&&navigator.canShare({files:[file]}))await navigator.share({files:[file]})
 else{download(nameFile,'image/jpeg',blob);if(share)toast('已下载纪念卡，可在相册中分享')}
 }catch(e){if(e.name!=='AbortError')toast('纪念卡生成失败，请重试')}
}
function dispatch(a,v){
 const e=get(v),i=Number(v)
 switch(a){
 case 'close':return back()
 case 'confirm':return clicked()
 case 'goto':return goto(i)
 case 'new':return edit(null,valid(v)?v:page===1?chosen:today)
 case 'detail':return detail(v)
 case 'edit':return edit(e)
 case 'save':return save()
 case 'sticker':draft.icon=i;if(get(draft.id))return drawPickers();if(i===0){$('#category').value='生日';$('#repeat').value='year';$('#repeat').onchange();draft.cover=1}else if(i===1){$('#category').value='旅行';draft.cover=2}else if(i===2){$('#category').value='生活';draft.cover=3}return drawPickers()
 case 'cover':if(i!==4){draft.photo='';draft.cover=i}return drawPickers()
 case 'photo':return filePick('photo')
 case 'tab':tab=i;return render()
 case 'sort':return sortSheet()
 case 'cat':cat=db.cats[i-1]||'';sortSheet();return render()
 case 'clearFilter':cat='';return render()
 case 'order':change(()=>db.sort=v);sortSheet();return render()
 case 'slide':slide=i;$('#hero').innerHTML=homeHero();return
 case 'pin':if(change(()=>e.pin=!e.pin)){slide=e.pin?featured().findIndex(x=>x.id===v):0;closeSheet();render();toast(e.pin?'已置顶':'已取消置顶')}return
 case 'archive':if(change(()=>{e.archived=!e.archived;if(db.widget===v)db.widget=''})){closeSheet();render();toast(e.archived?'已归档，提醒已暂停':'已恢复')}return
 case 'delete':return confirmAction('删除纪念日','确认删除「'+e.name+'」？删除后无法撤销。',()=>{if(change(()=>{db.events=db.events.filter(x=>x!==e);if(db.widget===v)db.widget=''})){closeSheet();render();toast('已删除')}},()=>detail(v))
 case 'clean':return confirmAction('清除示例纪念日','仅删除未编辑过的示例。自己添加或已编辑的记录会保留。',()=>{if(change(()=>{db.events=db.events.filter(e=>!e.demo);if(!get(db.widget))db.widget=''})){closeSheet();render();toast('示例已清除')}})
 case 'search':query='';return search()
 case 'notices':return notices()
 case 'allow':native.request();return closeSheet()
 case 'day':chosen=v;return render()
 case 'month':{const d=monthAdd(chosen,i);if(valid(d))chosen=d;return render()}
 case 'days':case 'after':case 'mile':return calc(a,v)
 case 'holidays':return holidays()
 case 'holiday':{const h=holidayList[i];edit(null,next(h));$('#name').value=h.name;$('#category').value=h.cat;$('#repeat').value=h.repeat;$('#repeat').onchange();draft.icon=h.icon;draft.cover=h.cover;return drawPickers()}
 case 'widgets':return widgets()
 case 'choose':if(change(()=>db.widget=v)){widgets();render();toast('小组件显示内容已更新')}return
 case 'skin':if(['auto','light','dark'].includes(v)&&change(()=>db.theme=v))render();return
 case 'allEvents':tab=0;cat='';return goto(0)
 case 'pinned':return sheet('已置顶',live().filter(e=>e.pin).map(e=>row(e)).join('')||empty('还没有置顶纪念日',''))
 case 'widgetSize':styleChoice=v;return widgets()
 case 'addWidget':return requestWidget()
 case 'goHome':return native.showHome()
 case 'rescan':native.refreshWidgets();widgetResult('rescan');setTimeout(checkWidget,1400);return
 case 'cats':return categories()
 case 'addCat':{const c=$('#newcat').value.trim();if(!c||db.cats.includes(c))return toast('分类为空或已存在');if(change(()=>db.cats.push(c))){categories();render()}return}
 case 'rmcat':if(db.events.some(e=>e.cat===db.cats[i]))return toast('还有纪念日使用此分类');if(cat===db.cats[i])cat='';change(()=>db.cats.splice(i,1));categories();return render()
 case 'archives':return archives()
 case 'restore':return filePick('restore')
 case 'backup':return download('拾日备份-'+today+'.json','application/json',JSON.stringify(db))
 case 'poster':case 'share':return poster(e,a==='share')
 case 'ics':return ics(e)
 }
}
document.addEventListener('click',ev=>{
 if(ev.target===layer)return back()
 const t=ev.target.closest('[data-a]');if(t)dispatch(...t.dataset.a.split(':'))
})
document.addEventListener('keydown',ev=>{if(ev.key==='Escape')back();if(ev.key==='Enter'&&ev.target.matches('[role=button]'))ev.target.click()})

let touch=null
main.addEventListener('touchstart',ev=>{touch=ev.target.closest('#hero')?ev.touches[0]:null},{passive:true})
main.addEventListener('touchend',ev=>{if(!touch)return;const dx=ev.changedTouches[0].clientX-touch.clientX,dy=ev.changedTouches[0].clientY-touch.clientY,n=featured().length;if(n>1&&Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy))dispatch('slide',(slide+n+(dx>0?-1:1))%n);touch=null},{passive:true})
function refresh(){const d=now();if(d!==today){if(chosen===today)chosen=d;today=d;render();deviceSync()}}
function launchWidget(){refresh();const e=widgetEvent();if(e)detail(e.id);else edit(null,today)}
matchMedia('(prefers-color-scheme:dark)').addListener(theme)
setInterval(refresh,60000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
render()
if(fresh)commit();else deviceSync()
if(storageError)toast('无法读取已保存的数据')

