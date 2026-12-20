import requests,concurrent.futures
from pathlib import Path
import json
root=Path('output/hd/alt')
root.mkdir(exist_ok=True)
ids={v['name']:k for k,v in json.load(open('output/models/chars.json',encoding='utf8')).items() if k.startswith('char_')}
def get(n):
 f=root/(n+'_2.png')
 if f.exists():return
 url='https://raw.githubusercontent.com/yuanyan3060/ArknightsGameResource/main/avatar/'+ids[n]+'_2.png'
 try:
  r=requests.get(url,timeout=10)
  if r.status_code==200 and r.content.startswith(b'\x89PNG'):f.write_bytes(r.content)
 except requests.RequestException:pass
with concurrent.futures.ThreadPoolExecutor(6) as pool:list(pool.map(get,json.load(open('db.json',encoding='utf8'))['o']))
print(len(list(root.glob('*_2.png'))))
