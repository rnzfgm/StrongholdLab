import { chromium } from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge'})
try{
  const p=await b.newPage()
  p.on('pageerror',console.error)
  p.on('console',msg=>{if(msg.type()==='warning')console.log(msg.text().slice(0,120))})
  await p.goto('http://localhost:5173')
  const truth=JSON.parse(fs.readFileSync('visual.json'))
  let offset=0,hits=0
  for(const id of ['2d1178c4','06e7f3fb','4b3fce3d',56,96,339,379]){
    const video=typeof id==='number'
    const file=video?'output/trial/maps/BV1hSU7zkExT-'+id+'.png':process.env.SAMPLE_DIR+'/mirasim-att-'+id+'.png'
    const result=await p.evaluate(async data=>{
      const img=new Image()
      img.src='data:image/png;base64,'+data
      await img.decode()
      const {scan}=await import('/scan.js')
      const {identify}=await import('/vision.js')
      const r=await scan(img)
      const a=identify(r.spots,[],r.layers)
      return {gear:r.gear,small:r.small,gold:r.gold,spots:a.map(s=>[s.auto,s.prediction?.name,s.supplemental,s.x,s.y,s.choices[0]?.name])}
    },fs.readFileSync(file).toString('base64'))
    console.log(id,result.small,result.gold,result.spots.map(([n,p,added,x,y,choice])=>(added?'+':'')+(n||'?'+choice)).join(' '))
    if(!video)assert.deepEqual(result.gear,id==="2d1178c4"?[]:["简易通讯机"]);
    if(video){
      assert.ok(!result.spots.some(([n])=>n==='-'),'Unexpected device exclusion')
      assert.equal(result.spots.length,({56:6,96:14,339:13,379:12})[id])
    }
    for(const [name,pred] of result.spots){
      assert.ok(pred,'Missing sprite inference')
      if(!video){
        if(name){assert.equal(name,truth[offset].name);hits++}
        offset++
      }
    }
  }
  console.log('automatic',hits,'/',offset)
  assert.equal(offset,32)
  assert.ok(hits>=31)
}finally{await b.close()}
