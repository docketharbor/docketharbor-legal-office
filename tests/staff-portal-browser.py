"""Mobile UI smoke using two isolated mock auth contexts. See the DB test for authorization."""
import base64
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
BASE='http://127.0.0.1:8787'
CDN='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js'
MOCK="""
window.supabase={createClient:()=>({auth:{onAuthStateChange:(fn)=>fn('INITIAL_SESSION',{user:{id:window.fixture.id,email:window.fixture.email}}),signOut:async()=>({error:null})},
async rpc(name,{p_action:action,p_data:data}){
  if(name!=='dh_staff_portal_v1') throw Error('wrong RPC');
  const f=window.fixture;
  window.calls.push([action,data]);
  const info={id:'firm-1',name:'Training firm',role:f.role};
  if(action==='list' && !data.firm_id)return {data:{firms:[info]}};
  const c={id:'case-1',reference:'DEMO-01',title:'Fictional case',status:'Open'};
  const m={...info,cases:[c],staff:f.role==='owner'?[{id:'person-1',email:'staff@example.invalid',role:'paralegal'}]:[],assignments:[],invites:[]};
  if(action==='list')return {data:m};
  if(action==='invite' && f.role==='owner')return {data:{code:'a'.repeat(64)}};
  if(action==='open_case' && data.case_id===c.id)return {data:c};
  throw Error('unexpected RPC '+action);
}})};
"""
def context(browser,device):
    profile=dict(p.devices[device])
    profile.pop('default_browser_type',None)
    ctx=browser.new_context(**profile)
    digest=base64.b64encode(hashlib.sha384(MOCK.encode()).digest()).decode()
    html=(ROOT/'staff-portal.html').read_text()
    import re
    html=re.sub(r'sha384-[^"]+', 'sha384-'+digest,html)
    ctx.route(BASE+'/staff-portal.html',lambda r:r.fulfill(body=html,content_type='text/html'))
    ctx.route(CDN,lambda r:r.fulfill(body=MOCK,content_type='application/javascript',headers={'access-control-allow-origin':'*'}))
    return ctx
server=subprocess.Popen([sys.executable,'-m','http.server','8787','--bind','127.0.0.1','--directory',str(ROOT)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    for _ in range(30):
        try:
            urlopen(BASE,timeout=.4).close()
            break
        except OSError:
            time.sleep(.1)
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get('DOCKET_CHROMIUM'),headless=True,args=['--no-sandbox'])
        with context(b,'iPhone 13') as manager, context(b,'Pixel 7') as staff:
            manager.add_init_script("window.calls=[]; window.fixture={id:'owner-1',email:'owner@example.invalid',role:'owner'};")
            staff.add_init_script("window.calls=[]; window.fixture={id:'person-1',email:'staff@example.invalid',role:'paralegal'};")
            a=manager.new_page(); a.goto(BASE+'/staff-portal.html')
            expect(a.locator('#management')).to_be_visible()
            a.locator('#invite input[name=email]').fill('new@example.invalid')
            a.get_by_role('button',name='Create invite').click()
            expect(a.locator('#code')).to_have_text('a'*64)
            a.get_by_role('button',name='Hide code').click()
            expect(a.locator('#code')).to_be_empty()
            q=staff.new_page(); q.goto(BASE+'/staff-portal.html')
            expect(q.locator('#role')).to_contain_text('Assigned cases only')
            expect(q.locator('#management')).to_be_hidden()
            q.get_by_role('button',name='Open case:',exact=False).click()
            expect(q.locator('#detailTitle')).to_have_text('Fictional case')
            assert q.evaluate("window.calls.at(-1)[0]")== 'open_case'
            assert q.evaluate("document.documentElement.scrollWidth <= innerWidth")
            q.get_by_role('button',name='Sign out').click()
            expect(q.locator('#signin')).to_be_visible()
            expect(q.locator('#caseDetail')).to_be_hidden()
            expect(q.locator('#detailTitle')).to_be_empty()
            print('iPhone owner invitation and Android paralegal open-case/sign-out worked with mocked auth/API.')
        b.close()
finally:
    server.terminate()
