from bs4 import BeautifulSoup as B
import json,re,requests,pathlib
def tables(name):
 p=pathlib.Path(name+'.html')
 if not p.exists():p.write_bytes(requests.get('https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录/'+name).content)
 return B(p.read_text('utf8'),'html.parser').select('.mw-parser-output table')
a={};o={};e={}
for t in tables('盟约报告'):
 h=t.tr.get_text(strip=True)
 if '激活所需人数' in h:
  n,k=h.split('激活所需人数')
  a[n]=[int(k),t.select('tr')[1].get_text(strip=True).split('※')[0]]
for i,t in enumerate(tables('干员数据库'),1):
 for r in t.select('tr')[2:]:
  x,y,z=r.select('td')
  name=x.a['title'] if x.a else x.get_text(strip=True)
  o[name]=[i,[j for j in y.stripped_strings if j in a],z.get_text(strip=True).split('※')[0][:320]]
for t in tables('装备数据库'):
 x=t.select('td')
 if len(x)<6 or not x[5].b:continue
 for note in x[5].select("i, [data-append-to]"):note.decompose()
 e[re.split('不会合并|会与特定',x[1].get_text(strip=True))[0]]=[int(x[4].text.strip()) if x[4].text.strip().isdigit() else 0,x[5].get_text(strip=True)]
print(len(o),len(e),len(a),[n for n in o if not o[n][1]],o['折桠'],list(e)[:8])
json.dump(dict(o=o,e=e,a=a),open('db.json','w',encoding='utf8'),ensure_ascii=False)

