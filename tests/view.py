from playwright.sync_api import sync_playwright
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
SC=HERE/'screens'
SC.mkdir(exist_ok=True)
APP=ROOT/'小满学走路.html'

def open_page(b,file=APP,size=(1440,900),errors=None,**kwargs):
    if errors is None:errors=[]
    page=b.new_page(viewport={'width':size[0],'height':size[1]},**kwargs)
    def err(text):
        print(text[:1300],flush=True);errors.append(text)
    page.on('pageerror',lambda e:err(str(e)+' '+str(e.stack)[:400]))
    page.on('console',lambda msg: err(msg.text) if msg.type=='error' else print(msg.text[:250]) if msg.type=='warning' else None)
    page.route('https://**/*',lambda r:r.abort())
    page.route('http://**/*',lambda r:r.abort())
    page.goto(file.as_uri(),wait_until='networkidle',timeout=30000)
    if errors: raise ValueError(errors[0][:400])
    page.wait_for_function('window.ready===true',timeout=15000)
    return page

if __name__=='__main__':
    import sys
    with sync_playwright() as p:
        b=p.chromium.launch(headless=True,channel='msedge')
        try:
            if '--proof' in sys.argv:
                pg=open_page(b,HERE/'proof.html')
                for i,args in enumerate([[],[-.98,.34,2.17],[-.51,.14,1.48],[2.72,.35,2.5]]):
                    print(pg.evaluate('a=>show(...a)',args));pg.screenshot(path=SC/f'proof{i}.png')
            else:
                pg=open_page(b)
                pg.screenshot(path=SC/'primary.png')
        finally:b.close()
