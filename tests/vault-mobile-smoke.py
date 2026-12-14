from playwright.sync_api import sync_playwright, expect
import os, subprocess, sys, time, urllib.request
from pathlib import Path
root=str(Path(__file__).resolve().parents[1])
port=8766
base=f'http://127.0.0.1:{port}'
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',root], stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    for i in range(30):
        try: urllib.request.urlopen(base, timeout=0.5).close(); break
        except Exception: time.sleep(0.1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('DOCKET_CHROMIUM'),headless=True,args=['--no-sandbox'])
        case= b'%PDF-1.7\nDocketHarbor non-sensitive test fixture\n'
        secret='test vault passphrase for fixture only'
        for profile in ['iPhone 13','Pixel 7']:
            config=dict(p.devices[profile]); config.pop('default_browser_type',None)
            ctx=browser.new_context(**config,accept_downloads=True,ignore_https_errors=bool(os.environ.get('DOCKET_QA_HTTPS_PROXY')))
            # Phone fallback; same public entry point, simulated device camera input.
            ctx.add_init_script("Object.defineProperty(window,'showDirectoryPicker',{value:undefined})")
            fixtures=os.environ.get('DOCKET_QA_CDN_FIXTURES')
            if fixtures:
                assets={
                   'https://cdn.tailwindcss.com/3.4.17':'tailwind.js',
                   'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js':'chart.js',
                   'https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js':'lucide.js',
                   'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js':'supabase.js',
                }
                for url,name in assets.items():
                    ctx.route(url, lambda route, _request, name=name: route.fulfill(path=str(Path(fixtures)/name),content_type='application/javascript'))
            page=ctx.new_page()
            errors=[]
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(base+'/index.html',wait_until='load',timeout=20000)
            expect(page.locator('#mainContent h2').first).to_be_visible(timeout=10000)
            expect(page.get_by_role('button',name='Open navigation')).to_be_visible()
            menu=page.get_by_role('button',name='Open navigation')
            expect(menu).to_have_attribute('aria-expanded','false')
            menu.tap()
            expect(menu).to_have_attribute('aria-expanded','true')
            link=page.get_by_role('link',name='Scan & Local Vault')
            expect(link).to_be_visible()
            expect(link).to_have_attribute('href','document-vault.html')
            assert page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth') <= 2, profile+' main page overflow'
            assert not errors, errors
            page.close()
            v=ctx.new_page()
            urls=[]
            v.on('request',lambda req: urls.append(req.url))
            v.goto(base+'/document-vault.html')
            expect(v.get_by_role('status')).to_contain_text('Ready')
            assert v.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth') <= 2, profile+' vault overflow'
            expect(v.locator('#camera')).to_have_attribute('capture','environment')
            expect(v.locator('#choose-directory')).to_be_hidden()
            selector, original, mime, payload = ('#camera','fixture.png','image/png',b'\x89PNG\r\n\x1a\nnon-sensitive fixture') if profile.startswith('iPhone') else ('#import-file','fixture.pdf','application/pdf',case)
            v.locator(selector).set_input_files({'name':original,'mimeType':mime,'buffer':payload})
            v.locator('#seal-password').fill(secret)
            v.locator('#seal-confirm').fill(secret)
            v.locator('#seal').tap()
            expect(v.get_by_role('status')).to_contain_text('Encrypted file ready')
            with v.expect_download() as out:
                v.locator('#save-download').tap()
            saved=out.value
            raw=saved.path().read_bytes()
            assert raw[:4]==b'DHV1' and payload not in raw and original.encode() not in raw
            v.locator('#encrypted-file').set_input_files({'name':saved.suggested_filename,'mimeType':'application/octet-stream','buffer':raw})
            v.locator('#open-password').fill('wrong passphrase sample')
            v.locator('#open').tap()
            expect(v.get_by_role('status')).to_contain_text('Could not unlock')
            v.locator('#open-password').fill(secret)
            v.once('dialog',lambda d:d.accept())
            with v.expect_download() as unlocked: v.locator('#open').tap()
            assert unlocked.value.path().read_bytes()==payload
            assert all(u.startswith(base+'/') for u in urls), urls
            print(profile+': responsive app/nav, vault, encrypted file save, and exact recovery passed; Chromium emulation')
            ctx.close()
        browser.close()
finally:
    server.terminate()
