from playwright.sync_api import sync_playwright
import pathlib, os, tempfile
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--allow-file-access-from-files'])
 page=b.new_page(viewport=dict(width=393,height=824),locale='zh-CN',timezone_id='Asia/Shanghai')
 page.on('pageerror',lambda e:print('PAGE ERROR',e))
 page.on('console',lambda e:print(e.text) if e.type=='error' else None)
 page.goto(pathlib.Path('app/src/main/assets/index.html').resolve().as_uri())
 def snap(n):page.wait_for_timeout(320);page.screenshot(path=n+'.png')
 def click(x):page.locator('[data-a="'+x+'"]').first.click(timeout=12000)
 import json, base64
 page.set_default_timeout(12000)
 failures=[]
 page.on('pageerror',lambda e:failures.append(str(e)))
 ev=page.evaluate
 tmp=tempfile.TemporaryDirectory();os.chdir(tmp.name);snap('home')
 print('date',ev('today'),flush=True)
 assert ev("next({date:'2024-02-29',repeat:'year'},'2025-01-01')")=='2025-02-28'
 assert ev("next({date:'2024-02-29',repeat:'year'},'2028-01-01')")=='2028-02-29'
 assert ev("occurrences({date:'2025-01-31',repeat:'month'},'2025-01-31','2025-04-30')")==['2025-01-31','2025-02-28','2025-03-31','2025-04-30']
 assert ev("next({date:'2024-02-10',repeat:'lunar'},'2025-01-01')")=='2025-01-29'
 assert ev("next({date:'2024-02-10',repeat:'lunar'},'2026-01-01')")=='2026-02-17'
 assert ev("diff('2024-03-01','2024-02-28')")==2
 print('dates ok',flush=True)
 click('clean');click('confirm')
 assert ev('live().length')==0
 click('new');page.fill('#name','团团和旺财搬到新家的纪念日');page.fill('#note','私人备注不分享')
 click('sticker:2');page.fill('#when','2025-03-16');page.select_option('#repeat','lunar');page.select_option('#alert','3')
 click('save');page.reload()
 assert ev('live()[0].name')=='团团和旺财搬到新家的纪念日'
 assert ev('alarms(live()).length')>=15
 uid=ev('live()[0].id')
 click('detail:'+uid)
 with page.expect_download() as download:click('share:'+uid)
 download.value.save_as('poster.jpg')
 click('close');click('goto:3');click('cats');page.fill('#newcat','宠物');click('addCat');click('close')
 with page.expect_download() as download:click('backup')
 download.value.save_as('copy.json')
 assert json.load(open('copy.json'))['cats'][-1]=='宠物'
 click('goto:0');click('detail:'+uid);click('archive:'+uid)
 assert ev('!live().length')
 click('goto:3');click('archives');click('detail:'+uid);click('archive:'+uid)
 assert ev('live().length')==1
 click('goto:0');click('detail:'+uid);click('delete:'+uid);click('confirm')
 assert ev('!db.events.length')
 click('goto:3');page.evaluate("filePick('restore')");page.set_input_files('#file','copy.json');click('confirm')
 assert ev('live()[0].id')==uid
 click('search');page.fill('#q','旺财');assert page.locator('#hits .item').count()==1
 click('close');click('goto:2');click('holidays');click('holiday:1');click('save');click('close')
 print('CRUD, export, restore, search, archive, holidays ok',flush=True)
 page.add_init_script("""window.Shiri={load:()=>localStorage.getItem('test'),save:r=>{localStorage.setItem('test',r);return true},sync:(c,a)=>window.card=JSON.parse(c),appearance:()=>{},share:b=>window.img64=b,enabled:()=>true,pinWidget:s=>{window.widgetCalled=s;widgetResult('waiting')},widgetStatus:()=>JSON.stringify({small:true,wide:true,smallCount:window.active||0,wideCount:0,supports:true})}""")
 page.reload()
 assert ev('window.card.id')=='d4'
 click('goto:3');click('widgets');click('choose:d1');click('addWidget')
 assert ev("window.card.id==='d1'&&widgetCalled==='wide'")
 page.wait_for_timeout(5400)
 assert "尚未检测到新增组件" in page.locator("#pinMessage").inner_text()
 ev("widgetResult('declined')")
 assert ev("document.querySelector('#guide').open")
 click('widgetSize:small');click('addWidget')
 assert ev("widgetCalled==='small'")
 ev("window.active=1;checkWidget()")
 assert '已添加新组件' in page.locator('#pinMessage').inner_text()
 ev("widgetResult('manual')")
 assert '不支持直接添加' in page.locator('#pinMessage').inner_text() and ev("document.querySelector('#guide').open")
 click('close');click('skin:dark')
 assert ev("document.documentElement.classList.contains('dark')")
 page.reload();click('goto:3')
 assert ev("document.documentElement.classList.contains('dark')")
 click('skin:light');click('new')
 page.locator('#repeat').click()
 page.locator('[data-opt="4"]').click()
 assert page.locator('#repeat').input_value()=='lunar'
 click('close');click('widgets')
 click('close');ev('launchWidget()');click('share:d1');page.wait_for_timeout(650)
 open('native.jpg','wb').write(base64.b64decode(ev('window.img64')))
 click('edit:d1');page.evaluate("filePick('photo')");page.set_input_files('#file','home.png');page.locator(".covers button").nth(4).wait_for();click('save')
 assert ev("window.card.photo.length>500")
 page.reload()
 assert ev("window.card.photo.length>500")
 for width in [320,360,393,430,768]:
  page.set_viewport_size({'width':width,'height':810})
  for k in range(4):
   ev('goto('+str(k)+')')
   assert ev("document.documentElement.scrollWidth<=innerWidth")
 print('bridge simulation, photo and viewport tests passed',failures)
 assert not failures
 b.close()
 os.chdir(pathlib.Path(__file__).resolve().parent)
 tmp.cleanup()
