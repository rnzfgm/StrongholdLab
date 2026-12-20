from pathlib import Path
import requests,json,bs4,concurrent.futures,io
from PIL import Image
root=Path('output/hd/faces')
root.mkdir(parents=True,exist_ok=True)
s=bs4.BeautifulSoup(Path('干员数据库.html').read_text('utf8'),'html.parser')
items={}
for table in s.select('.mw-parser-output table'):
 for row in table.select('tr')[2:]:
    n=row.td.a['title'] if row.td.a else row.td.get_text(strip=True)
    if row.td.img:items[n]=row.td.img['src']
def get(n):
 f=root/(n+'.png')
 if f.exists():return
 for _ in range(2):
    try:
        r=requests.get(items[n],timeout=10)
        r.raise_for_status()
        Image.open(io.BytesIO(r.content)).convert('RGBA').save(f)
        return
    except Exception:pass
 print(n)
with concurrent.futures.ThreadPoolExecutor(6) as pool:list(pool.map(get,items))
print(len(items),len(list(root.glob('*.png'))))
