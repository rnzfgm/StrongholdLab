import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const d='output/hd/', cases=JSON.parse(fs.readFileSync('docs/hd-cases.json'))
const b=await chromium.launch({channel:'msedge'})
try{
const p=await b.newPage({viewport:{width:412,height:915},isMobile:true,hasTouch:true})
p.on('pageerror',console.error)
await p.goto(process.env.SITE_URL||'http://localhost:4173')
for(const k of Object.keys(cases)){
const file=d+cases[k].id+'.jpg'
await p.getByText('新的一局').click()
await p.evaluate(()=>localStorage.removeItem('terminal.v1'))
const start=Date.now()
await p.locator('input[type=file]').first().setInputFiles(file)
await p.locator('.mask').waitFor({state:'hidden',timeout:60000})
const s=await p.evaluate(()=>JSON.parse(localStorage['terminal.v1']||'[]')[0])
if(s)await p.locator('.operation[data-action]').waitFor({timeout:30000}).catch(()=>{})
const a=await p.locator('.operation').getAttribute('data-action',{timeout:500}).catch(()=>null)
console.log(k,Date.now()-start,a,s?.round,s?.gold,s?.upgrade,s?.refreshes,s?.field.length,s?.bench.length,s?.pending,s?.gear.join(','),s?.shop.map(i=>(i.name||'?')+(i.cost??'?')).join('/'))
const expected=cases[k]
if(expected.names){
  assert.equal(s.gold,expected.gold)
  expected.names.forEach((name,j)=>{
    if(name==='-')return
    const card=s.shop.find(p=>Math.abs(p.crop[0]-(374+228*j)/2000)<.012)
    assert.equal(card?.name,name)
    assert.equal(card?.cost,Number(expected.prices[j]))
  })
}
}
}finally{await b.close()}
