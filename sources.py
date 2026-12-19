import requests,json,concurrent.futures,pathlib,time,re
from pathlib import Path
root=Path('output/models')
root.mkdir(exist_ok=True,parents=True)
def get(url,p):
 if p.exists():return p.read_bytes()
 for _ in range(2):
  try:
   r=requests.get(url,timeout=12)
   if r.status_code==404:break
   r.raise_for_status()
   p.write_bytes(r.content);return r.content
  except Exception:time.sleep(1)
 raise RuntimeError(url)
names=json.load(open('db.json',encoding='utf8'))['o']
chars=json.loads(get('https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData/master/zh_CN/gamedata/excel/character_table.json',root/'chars.json'))
ids={v['name']:k for k,v in chars.items() if k.startswith('char_')}
def meta(n):
 try:
  k=ids[n]
  d=json.loads(get('https://torappu.prts.wiki/assets/char_spine/'+k+'/meta.json',root/(k+'.json')))
  return [(n,skin+(' · 背面' if side=='背面' else ''),d['prefix']+model[side]['file']) for skin,model in d['skin'].items() for side in ('正面','战斗','背面') if side in model]
 except Exception as e:print('skip',n,str(e),flush=True);return []
def download(item):
 n,skin,url=item
 try:
  key=('back_' if '/back/' in url else '')+url.split('/')[-1]
  atlas=get(url+'.atlas',root/(key+'.atlas')).decode()
  get(url+'.skel',root/(key+'.skel'))
  get(url.rsplit('/',1)[0]+'/'+atlas.strip().splitlines()[0],root/(key+'.png'))
 except Exception as e:print(str(e),flush=True)
with concurrent.futures.ThreadPoolExecutor(6) as pool:
 allitems=sum(pool.map(meta,names),[])
 allitems.sort(key=lambda x:x[1]!='默认')
 (root/'index.json').write_text(json.dumps(allitems,ensure_ascii=False),encoding='utf8')
 print('models',len(allitems),flush=True)
 list(pool.map(download,allitems))


