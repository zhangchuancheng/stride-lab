from view import *
import json,time
report=json.loads((ROOT/'records/validation.json').read_text())
errors=[]
results=[]
def check(tag,result):
    print(tag,result,flush=True)
    results.append([tag,result])
    assert result,tag
with sync_playwright() as p:
    b=p.chromium.launch(channel="msedge",headless=True)
    try:
        pg=open_page(b,errors=errors)
        pg.set_default_timeout(10000)
        def shot(s):
            pg.screenshot(path=SC/(s+'.png'))
        def click(id):
            pg.locator(id).click()
        def text(s):
            return pg.locator(s).inner_text()
        def wait(s,t,timeout=11000):
            pg.wait_for_function('([s,t])=>document.querySelector(s).textContent.includes(t)',arg=[s,t],timeout=timeout)
        def slide(id,v):
            pg.locator(id).evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}",v)
        check('no external resources',pg.evaluate("!performance.getEntriesByType('resource').some(e=>/^https?:/.test(e.name))"))
        shot("home")
        click('#sound');check('sound',pg.locator('#sound').get_attribute('title')=='关闭声音')
        click('#roam');pg.wait_for_function("parseFloat(document.querySelector('#travel').textContent)>.4")
        click('#detail');pg.wait_for_timeout(300);shot('roam')
        pg.keyboard.press('Space');pg.wait_for_timeout(140);v=text('#travel');pg.wait_for_timeout(310)
        check('pause',v==text('#travel'))
        pg.keyboard.press('Space');click('#detail');click('#roam')
        pg.keyboard.down('w');pg.wait_for_timeout(720);pg.keyboard.up('w')
        check('manual forward',float(text('#travel'))>float(v)+.25)
        pg.keyboard.press('r');wait('#travel','0.00')
        pg.mouse.click(1040,603);wait('#state','走向目标')
        pg.wait_for_function("parseFloat(document.querySelector('#travel').textContent)>.1")
        click('#sketch');pg.wait_for_timeout(180)
        pg.mouse.move(490,461);pg.mouse.down()
        pg.mouse.move(705,298,steps=12);pg.mouse.move(1022,512,steps=16)
        shot('drawing');pg.mouse.up();wait('#state','循线行走')
        click('#reset');click('#knock')
        wait('#state','正在起身');shot('getup')
        wait('#toast','站稳了');check('free recovery',text('#toast'))
        click('#camera');pg.wait_for_timeout(210);shot('chase')
        click('#help');check('instructions',pg.locator('dialog').is_visible());pg.keyboard.press('Escape')
        click('#notebook');pg.wait_for_timeout(250);shot('notes')
        check('notes','14,745,600' in text('article'));click('#close')
        click('[data-mode="match"]:is(button)');pg.wait_for_timeout(490)
        slide('#seek',400);pg.wait_for_timeout(250);shot('match')
        for j,i in enumerate([0,100,1800]):
            label=pg.locator('#lanes output').nth(j).inner_text()
            check('distance '+str(i)+' '+label,format(report['walk'][str(i)][0]['x'],'.2f') in label)
        click('#orders button:nth-child(2)');slide('#seek',115);pg.wait_for_timeout(170)
        wait('#lanes>div:nth-child(2) output','2.18');shot('failmatch')
        slide('#seek',25);pg.wait_for_timeout(200);check('rewind','跌倒' not in text('#lanes'))
        click('#orders button:nth-child(3)');slide('#seek',400);pg.wait_for_timeout(120)
        check('turn',text('#lanes>div:nth-child(3) output'))
        click('[data-mode="stress"]:is(button)');pg.wait_for_timeout(120);shot('test')
        for i in range(3):click('#rate')
        wait('#rate','2×');check('2x',text('#rate')=='2×')
        click('#test');wait('#state','起身成功');shot('success')
        check('28 left',text('#infoB')=='用时 2.00 s')
        for i,phase in enumerate([10,14,12]):
            if phase==12:click('#failcase')
            else:
                click('#dirs button:nth-child(3)');slide('#force',11);slide('#phase',phase);click('#test')
            wait('#state','起身失败',16000)
            check('failed phase '+str(phase),text('#infoA')=='预演 63 种动作')
            if phase==12:shot('failure')
            click('#retry')
            wait('#state','重新站稳',16000)
            check('new plan '+str(phase),text('#infoA')=='新组合 16 套')
            if phase==12:shot('rescued')
        click('#dirs button:nth-child(1)');slide('#force',3);click('#test')
        wait('#state','全程站稳');check('14 left',text('#infoB'))
        click('button[data-mode="field"]')
        for i in range(3):click('#rate')
        click('#sketch');click('#roam');wait('#state','留下足迹')
        wait('#toast','路线完成',33000);shot('heart')
        check('heart path',17<float(text('#travel'))<19)
        for w,h,tag in [(390,844,'phone'),(1280,720,'laptop')]:
            pg.set_viewport_size({'width':w,'height':h})
            for name in ['field','match','stress']:
                click('button[data-mode="'+name+'"]')
                pg.wait_for_timeout(480);shot(tag+name)
                bad=pg.evaluate("""()=>Array.from(document.querySelectorAll('button,input')).filter(b=>{let r=b.getBoundingClientRect();return r.width>0&&(r.left<-.1||r.right>innerWidth+1||r.top<-.1||r.bottom>innerHeight+.1)}).map(b=>b.id||b.innerText)""")
                check(tag+name+' fit '+str(bad),not bad)
        check('browser errors '+str(len(errors)),not errors)
        (ROOT/'records/browser.json').write_text(json.dumps({'browser':b.version,'checks':results},ensure_ascii=False,indent=2),encoding='utf-8')
    finally:
        if 'pg' in locals() and not pg.is_closed() and not (ROOT/'records/browser.json').exists():pg.screenshot(path=SC/'last.png')
        b.close()
