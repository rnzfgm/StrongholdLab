import fs from 'node:fs'
import * as ort from 'onnxruntime-web/wasm'
import assert from 'node:assert/strict'
import {identify} from './vision.js'
const dir='output/trial/'
const read=file=>JSON.parse(fs.readFileSync(file+'.json','utf8'))
ort.env.wasm.numThreads=1
const session=await ort.InferenceSession.create(fs.readFileSync(dir+'pilot.onnx'),{executionProviders:['wasm']})
const names=read(dir+'names')
assert.ok(fs.existsSync('output/spot.json'),'Missing local evaluation crops')
for(const file of ['spot','12256bb7','51498abd']){
  if(!fs.existsSync('output/'+file+'.json'))continue
  const spots=read('output/'+file), values=new Float32Array(spots.length*3060)
  spots.forEach(({sample},i)=>{
    for(let c=0;c<3;c++)for(let j=0;j<1020;j++)values[i*3060+1020*c+j]=sample[j*4+c]/127.5-1
  })
  const start=performance.now()
  const {logits}=await session.run({rgb:new ort.Tensor('float32',values,[spots.length,3,34,30])})
  console.log(file,Math.round(performance.now()-start),'ms')
  const expected=read(dir+file)
  const baseline=identify(spots,[])
  const truth=file==='spot' ? read('visual') : []
  const db=read("db").o
  let ranked=0, correct=0, agree=0, extra=0
  const bench={'12256bb7':['迷迭香','云迹','真理','卡达'],'51498abd':['褐果','慕斯','慕斯','陨星']}[file]
  spots.forEach((s,i)=>{
    const row=logits.data.subarray(i*names.length,(i+1)*names.length)
    const name=names[row.indexOf(Math.max(...row))]
    assert.equal(name,expected[i][0][0])
    if (truth.length) {
      const sameTier=names.map((n,j)=>db[n][0]===s.tier?row[j]:-Infinity)
      if (truth[i].name===names[sameTier.indexOf(Math.max(...sameTier))]) ranked++
      if (truth[i].name===name) correct++
      if (!baseline[i].auto && baseline[i].choices[0]?.name===name) {
        agree++
        if (truth[i].name===name) extra++
      }
    } else if (s.zone==='bench' && name===bench.shift()) correct++
    if(!truth.length || truth[i].name!==name)
      console.log(i,truth[i]?.name||'-',baseline[i].auto||baseline[i].choices[0]?.name,expected[i][0])
  })
  if(truth.length) console.log({correct,ranked,agree,extra})
  else console.log('bench correct',correct,'/ 4')
}
await session.release()
