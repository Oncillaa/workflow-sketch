"""Workflow Sketch local browser acceptance. Requires Python Playwright, Chromium, and Node 20+."""
import json, os, subprocess, tempfile
from pathlib import Path
from urllib.parse import urlparse
from xml.etree import ElementTree as ET
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
checks=[]
def verify(value,label):
 assert value,label
 checks.append(label)

def run():
 with tempfile.TemporaryDirectory() as temp,subprocess.Popen(['node','server.mjs'],cwd=ROOT,env={**os.environ,'PORT':'0','BASE_PATH':'/apps/workflow-sketch/'},stdout=subprocess.PIPE,text=True) as server:
  try:
   url=server.stdout.readline().strip().split()[-1]; unsafe=Path(temp)/'bad.json';invalid=Path(temp)/'invalid.json'
   with sync_playwright() as pw:
    opts={'headless':True,'args':['--disable-dev-shm-usage']}
    if os.getenv('WORKFLOW_CHROMIUM'):opts['executable_path']=os.environ['WORKFLOW_CHROMIUM']
    b=pw.chromium.launch(**opts);errors=[];requests=set();bad=[]
    def watch(p):
     p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:requests.add(r.url));p.on('response',lambda r:bad.append([r.status,r.url]) if r.status>=400 else None);p.on('dialog',lambda d:d.accept())
    desk=b.new_context(viewport={'width':1400,'height':920},locale='en-US',accept_downloads=True)
    p=desk.new_page();watch(p);p.goto(url,wait_until='networkidle')
    verify(p.locator('#doc-title').inner_text()=='Editorial handoff','English demo loaded')
    verify(p.locator('[data-node]').count()==6 and p.locator('[data-edge]').count()==6,'rendered six nodes and links')
    if os.getenv('WORKFLOW_SCREENSHOTS'):p.screenshot(path=str(ROOT/'docs/desktop.png'),full_page=True)
    node=p.locator('[data-node="n3"]');node.focus();node.press('ArrowRight');verify(p.locator('#node-x').input_value()=='656','arrow moves node eight units')
    node.press('Shift+ArrowDown');verify(p.locator('#node-y').input_value()=='142','shift arrow moves 32 units')
    p.locator('#undo').click();verify(p.locator('#node-y').input_value()=='110','undo keyboard motion')
    p.locator('#redo').click();verify(p.locator('#node-y').input_value()=='142','redo keyboard motion')
    box=node.bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+42,y+32,steps=6);p.mouse.up()
    verify(int(p.locator('#node-x').input_value())>656 and int(p.locator('#node-y').input_value())>142,'real pointer drag persisted new coordinates')
    before_arrange=p.locator('#node-x').input_value();p.locator('#arrange').click();verify(p.locator('#node-x').input_value()!=before_arrange,'one-click arrangement changes positions');p.locator('#undo').click();verify(p.locator('#node-x').input_value()==before_arrange,'undo arrangement restores original coordinates')
    old_box=p.locator('#board').get_attribute('viewBox');p.locator('#zoom-in').click();verify(p.locator('#board').get_attribute('viewBox')!=old_box,'zoom changes view');p.locator('#fit').click()
    p.locator('#connect').click();p.locator('[data-node="n1"]').focus();p.locator('[data-node="n1"]').press('Enter');verify(p.evaluate('document.activeElement?.dataset.node')=='n1','keyboard connection retains first endpoint focus');p.locator('[data-node="n5"]').focus();p.locator('[data-node="n5"]').press('Enter');verify(p.locator('[data-edge]').count()==7,'on-board keyboard connection');p.locator('#undo').click()
    p.locator('#objects').select_option('n3')
    p.locator('#node-label').fill('<Review> & 🗂');p.locator('#node-note').fill('Private synthetic comment');p.get_by_role('button',name='Save node',exact=True).click()
    verify('<Review> & 🗂' in p.locator('[data-node="n3"]').text_content() and not p.locator('review').count(),'user label renders as inert text')
    p.locator('#node-label').fill('');p.get_by_role('button',name='Save node',exact=True).click();verify(bool(p.locator('#inspect-body [role=alert]').inner_text()),'invalid field has visible feedback')
    for wide in ('Ш'*64,'😀'*32):
     p.locator('#node-label').fill(wide);p.get_by_role('button',name='Save node',exact=True).click()
     lengths=p.locator('[data-node="n3"] [data-captions] text').evaluate_all('items=>items.map(t=>t.getComputedTextLength())')
     verify(max(lengths)<=155 and len(lengths)==2,'wide Unicode captions fit node '+wide[:1])
    p.locator('#node-label').fill('Review again');p.get_by_role('button',name='Save node',exact=True).click()
    p.locator('#add-node').click();p.locator('#add-kind').select_option('end');p.locator('#add-label').fill('Ship artifact');p.locator('#modal-inner').get_by_role('button',name='Add node').click()
    verify(p.locator('[data-node]').count()==7 and p.locator('#objects').input_value()=='n7','new node inserted with a stable ID')
    p.locator('#connect').click();p.locator('#new-from').select_option('n6');p.locator('#new-to').select_option('n7');p.locator('#new-edge-label').fill('Approved');p.get_by_role('button',name='Create link').click()
    verify(p.locator('#edge-label').input_value()=='Approved' and p.locator('[data-edge]').count()==7,'connection through keyboard-accessible inspector')
    p.locator('#edge-to').select_option('n6');p.get_by_role('button',name='Save link').click();verify('cannot link to itself' in p.locator('#inspect-body [role=alert]').inner_text(),'self link rejected inline')
    p.locator('#edge-to').select_option('n7');p.get_by_role('button',name='Save link').click()
    p.locator('#connect').click();p.locator('#new-from').select_option('n1');p.locator('#new-to').select_option('n2');p.get_by_role('button',name='Create link').click();verify('already exists' in p.locator('#inspect-body [role=alert]').inner_text(),'duplicate link rejected')
    p.keyboard.press('Escape');p.locator('#objects').select_option('n7');p.get_by_role('button',name='Remove node').click();p.locator('#modal-inner').get_by_role('button',name='Delete',exact=True).click()
    verify(p.locator('[data-node]').count()==6 and p.locator('[data-edge]').count()==6,'node deletion cascades links')
    p.locator('#undo').click();verify(p.locator('[data-node]').count()==7 and p.locator('[data-edge]').count()==7,'undo restores dependent links')
    p.locator('#rename').click();p.locator('#doc-name').fill('Private workflow');p.get_by_role('button',name='Save title').click()
    p.locator('#export').click()
    with p.expect_download() as job:p.get_by_role('button',name='Download SVG').click()
    svg=Path(temp)/'drawing.svg';job.value.save_as(svg);root=ET.parse(svg).getroot();raw=svg.read_text()
    verify(root.tag.endswith('svg') and root.attrib['aria-label']=='Private workflow','SVG export is valid standalone XML')
    verify('Private synthetic comment' not in raw and '<script' not in raw and '<foreignObject' not in raw,'SVG export omits notes and executable elements')
    with p.expect_download() as job:p.get_by_role('button',name='Download JSON').click()
    out=Path(temp)/'diagram.json';job.value.save_as(out);fixture=json.loads(out.read_text());verify(fixture['nodes'][2]['note']=='Private synthetic comment' and len(fixture['edges'])==7,'JSON export preserves notes and graph')
    p.keyboard.press('Escape');p.locator('#new').click();p.get_by_role('button',name='Blank board').click();verify(p.locator('[data-node]').count()==0,'blank canvas')
    p.locator('#open').click();p.locator('#json-file').set_input_files(str(out));p.locator('#modal-inner').get_by_role('button',name='Import',exact=True).click()
    verify(p.locator('#doc-title').inner_text()=='Private workflow' and p.locator('[data-node]').count()==7,'native file input restores saved diagram')
    fixture['edges'][0]['to']='n8888';unsafe.write_text(json.dumps(fixture));invalid.write_text('{')
    for f in (unsafe,invalid):
     p.locator('#open').click();p.locator('#json-file').set_input_files(str(f));p.locator('#modal-inner').get_by_role('button',name='Import',exact=True).click()
     verify(bool(p.locator('#modal-inner [role=alert]').inner_text()) and p.locator('#doc-title').inner_text()=='Private workflow','bad import preserves original: '+f.name);p.keyboard.press('Escape')
    p.locator('#lang').click();verify(p.locator('#doc-title').inner_text()=='Private workflow' and p.locator('#new').inner_text()=='Создать','language toggle preserves authored content')
    desk.set_offline(True);p.locator('#add-node').click();p.locator('#modal-inner').get_by_role('button',name='Добавить узел').click();verify(p.locator('[data-node]').count()==8,'already loaded editor works without the network')
    for width in (390,320):
     mob=b.new_context(viewport={'width':width,'height':844},device_scale_factor=1,locale='ru-RU',is_mobile=True,has_touch=True)
     m=mob.new_page();watch(m);m.goto(url,wait_until='networkidle')
     verify(m.locator('#doc-title').inner_text()=='Редакционный цикл','Russian sample by locale '+str(width))
     verify(m.evaluate('document.documentElement.scrollWidth===document.documentElement.clientWidth'),'no horizontal page overflow '+str(width))
     if os.getenv('WORKFLOW_SCREENSHOTS') and width==390:m.screenshot(path=str(ROOT/'docs/mobile.png'),full_page=True)
     m.locator('#objects').select_option('n2');m.locator('#node-label').fill('Мобильная заметка');m.get_by_role('button',name='Сохранить узел').click()
     verify('Мобильная заметка' in m.locator('[data-node="n2"]').text_content(),'mobile edit '+str(width))
     m.locator('#connect').click();m.locator('#new-from').select_option('n2');m.locator('#new-to').select_option('n5');m.get_by_role('button',name='Создать связь').click();verify(m.locator('[data-edge]').count()==7,'mobile link '+str(width))
     mob.close()
    portable=Path(temp)/'standalone.html'
    subprocess.run(['node','tools/build-portable.mjs'],cwd=ROOT,env={**os.environ,'WORKFLOW_OUT':str(portable)},check=True,stdout=subprocess.DEVNULL)
    offline=b.new_context(viewport={'width':1000,'height':750},locale='en-US',offline=True,accept_downloads=True)
    filepage=offline.new_page();file_errors=[];file_requests=[]
    filepage.on('pageerror',lambda e:file_errors.append(str(e)));filepage.on('request',lambda r:file_requests.append(r.url))
    filepage.goto(portable.as_uri(),wait_until='load');expect(filepage.locator('#doc-title')).to_have_text('Editorial handoff')
    verify(filepage.locator('[data-node]').count()==6,'single portable HTML opens directly from disk offline')
    filepage.locator('#open').click();filepage.locator('#json-file').set_input_files(str(out));filepage.locator('#modal-inner').get_by_role('button',name='Import',exact=True).click()
    verify(filepage.locator('#doc-title').inner_text()=='Private workflow' and filepage.locator('[data-edge]').count()==7,'portable HTML can import real JSON offline')
    filepage.locator('#export').click()
    with filepage.expect_download() as job:filepage.get_by_role('button',name='Download SVG').click()
    new_svg=Path(temp)/'standalone.svg';job.value.save_as(new_svg);verify(ET.parse(new_svg).getroot().attrib['aria-label']=='Private workflow','portable offline SVG download')
    verify(not file_errors and not any(i.startswith(('http://','https://')) for i in file_requests),'portable makes zero HTTP requests and throws zero errors')
    offline.close()
    verify(not errors,'no unhandled browser errors: '+str(errors))
    verify(not bad,'no runtime HTTP errors: '+str(bad))
    verify(all(urlparse(x).netloc==urlparse(url).netloc or x.startswith('blob:') for x in requests),'no remote requests')
    b.close()
  finally:server.terminate()
 print(str(len(checks))+' browser checks passed')
if __name__=='__main__':run()
