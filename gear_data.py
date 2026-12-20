from pathlib import Path
from bs4 import BeautifulSoup
import json, re, requests, concurrent.futures
from PIL import Image
from io import BytesIO
out=Path('output/equipment')
out.mkdir(exist_ok=True,parents=True)
data=json.loads(Path('db.json').read_text('utf8'))
tables=BeautifulSoup(Path('装备数据库.html').read_text('utf8'),'html.parser').select('.mw-parser-output table')
items={}
for t in tables:
    cells=t.select('td')
    if len(cells)<6 or not cells[5].b: continue
    n=re.split('不会合并|会与特定',cells[1].get_text(strip=True))[0]
    if n not in data['e']: continue
    items[n]=(cells[0].get_text(strip=True)[0],t.img['src'])
def get(n):
    f=out/(n+'.png')
    if not f.exists():
        r=requests.get(items[n][1],timeout=18)
        r.raise_for_status()
        Image.open(BytesIO(r.content)).convert('RGBA').save(f)
with concurrent.futures.ThreadPoolExecutor(5) as pool:
    for job in concurrent.futures.as_completed([pool.submit(get,k) for k in items]):
        if job.exception():print(str(job.exception())[:40])
print(len(items),len(list(out.glob('*.png'))))

import base64
refs={}
for n,(tier,url) in items.items():
    im=Image.open(out/(n+'.png')).convert('RGBA').resize((24,24),Image.Resampling.BOX)
    buf=bytearray()
    for y in range(24):
        for x in range(24):
            r,g,b,a=im.getpixel((x,y))
            if a>215:buf.extend([x,y,r,g,b])
    refs[n]=['ⅠⅡⅢⅣⅤⅥ'.index(tier)+1,base64.b64encode(buf).decode()]
chars=json.loads(Path('output/models/chars.json').read_text('utf8'))
roles={v['name']:[v['profession'],v['position'],v['tagList']] for k,v in chars.items() if k.startswith('char_') and v['name'] in data['o']}
Path('gear-icons.json').write_text(json.dumps(refs,ensure_ascii=False),'utf8')
Path('roles.json').write_text(json.dumps(roles,ensure_ascii=False),'utf8')
