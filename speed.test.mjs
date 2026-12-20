import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge'})
try {
  const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:412,height:915}})
  await p.addInitScript(()=>{
    const Native=window.Worker
    window.Worker=class extends Native{
      postMessage(...args){
        const t=performance.now()
        this.addEventListener('message',()=>window.stages.push(Math.round(performance.now()-t)),{once:true})
        super.postMessage(...args)
      }
    }
    window.stages=[]
  })
  await p.goto(process.env.SITE_URL||'http://localhost:4173')
  for(const [id,gold,count] of [['12256bb7',5,12],['51498abd',11,12],['06e7f3fb',19,17],['4b3fce3d',2,10],['2d1178c4',4,5]]){
    await p.getByText("新的一局").click()
    const t=Date.now()
    await p.locator("input[type=file]").first().setInputFiles(process.env.SAMPLE_DIR+'/mirasim-att-'+id+([5,11].includes(gold)?'.jpg':'.png'))
    await p.locator('.mask').waitFor({state:"hidden",timeout:60000})
    await p.locator('.operation[data-action]').waitFor()
    const [s,stages]=await p.evaluate(()=>[JSON.parse(localStorage['terminal.v1'])[0],window.stages.splice(0)])
    console.log(id,Date.now()-t,stages,s.round,s.gold,s.pending,s.shop.map(i=>i.name||'?').join('/'),s.gear)
    assert.equal(s.gold,gold)
    if(id==='2d1178c4')assert.deepEqual(s.shop.map(p=>p.name),['盟约之币','野鬃','折桠','褐果'])
    if(id==='06e7f3fb')assert.ok(s.pending<=1)
    assert.equal(s.field.length+s.bench.length+s.pending,count)
  }
} finally {await b.close()}
