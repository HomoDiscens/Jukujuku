import sys,asyncio
from playwright.sync_api import sync_playwright
src=sys.argv[1];out=sys.argv[2]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':780},device_scale_factor=2)
    errs=[];pg.on('console',lambda m:m.type=='error' and errs.append(m.text));pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+src);pg.wait_for_timeout(400);pg.screenshot(path=out+'/a_setup.png')
    pg.evaluate("""()=>{const A=window.__ar;const s=A.POI.find(p=>p.t==='gate'&&p.n==='東改札'&&p.lv==='B1');A.pickS(s.i,s);A.SEL.d=A.POI.find(p=>p.t==='exit'&&p.n==='A14');A.refresh()}""")
    pg.wait_for_timeout(200);pg.screenshot(path=out+'/b_picked.png')
    pg.check('#sim');pg.click('#start');pg.wait_for_timeout(600);pg.screenshot(path=out+'/c_start.png')
    pg.evaluate("()=>{const S=window.__ar.ST;S.simP=12;window.__ar.advance(9);S.walk=true}");pg.wait_for_timeout(1800);pg.screenshot(path=out+'/d_walk.png')
    pg.evaluate("()=>{const S=window.__ar.ST;S.walk=false;S.simH+=0}");pg.wait_for_timeout(400);pg.screenshot(path=out+'/e_turned.png')
    print('errors',errs);b.close()
