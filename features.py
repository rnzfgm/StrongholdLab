from PIL import Image
import json,base64
refs=[]
for n,skin,url in json.load(open('output/models/index.json',encoding='utf8')):
 im=Image.open('output/pose/'+('back_' if '/back/' in url else '')+url.split('/')[-1]+'.png').crop((38,49,138,169)).resize((20,24),Image.Resampling.BOX)
 buf=bytearray()
 for y in range(23):
  for x in range(2,18):
   r,g,b,a=im.getpixel((x,y))
   if a>210:buf.extend([x,y,r,g,b])
 if len(buf)<200:print('bad',n,skin);continue
 refs.append([n,skin,base64.b64encode(buf).decode()])
print(len(refs),len(set(r[0] for r in refs)))
json.dump(refs,open('references.json','w',encoding='utf8'),ensure_ascii=False)

