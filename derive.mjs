import {chromium} from 'playwright'
import fs from 'node:fs'
const b=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']}),p=await b.newPage()
await p.goto('http://localhost:5173')
await p.evaluate(async()=>{window.gen=(await import('/derive.js')).derive})
fs.mkdirSync('output/pose',{recursive:true})
for(const [n,skin,url] of JSON.parse(fs.readFileSync('output/models/index.json'))){
 const key=(url.includes('/back/')?'back_':'')+url.split('/').at(-1),f='output/pose/'+key+'.png'
 if(fs.existsSync(f)||!fs.existsSync('output/models/'+key+'.png'))continue
 try{let r=await p.evaluate(k=>window.gen(k),key);fs.writeFileSync(f,Buffer.from(r.split(',')[1],'base64'))}
 catch(e){console.log(key,e.message.slice(0,120))}
}
await b.close()


