import sys
from playwright.sync_api import sync_playwright
base=sys.argv[1];out=sys.argv[2];spots=sys.argv[3:]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':420,'height':760},device_scale_factor=2)
    errs=[];pg.on('console',lambda m:m.type in('error','warning') and errs.append(m.text[:200]));pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
    for k,sp in enumerate(spots):
        id_,yaw=sp.split('@')
        pg.goto(base+'#'+id_);pg.wait_for_timeout(9000)
        pg.evaluate("y=>{const r=window.__rv;if(r&&r.st){r.st.yaw=y;r.st.pitch=0.02;r.st.dirty=true}}",float(yaw))
        pg.wait_for_timeout(2500);pg.screenshot(path='%s/v%d.png'%(out,k))
    print('errors',errs[:8]);b.close()
