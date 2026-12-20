import fs from 'node:fs'
import * as ort from 'onnxruntime-web/wasm'
import assert from 'node:assert/strict'
import {identify} from './vision.js'
const dir='output/trial/v4/'
const read=file=>JSON.parse(fs.readFileSync(file+'.json','utf8'))
ort.env.wasm.numThreads=1
const session=await ort.InferenceSession.create(fs.readFileSync(dir+'pilot.onnx'),{executionProviders:['wasm']})
const names=read(dir+'names')
assert.ok(fs.existsSync('output/spot.json'),'Missing local evaluation crops')
for(const file of ['spot','12256bb7','51498abd','trial/new']){
  if(!fs.existsSync('output/'+file+'.json'))continue
  const spots=read('output/'+file), values=new Float32Array(spots.length*3060)
  spots.forEach(({sample},i)=>{
    for(let c=0;c<3;c++)for(let j=0;j<1020;j++)values[i*3060+1020*c+j]=sample[j*4+c]/127.5-1
  })
  const start=performance.now()
  const {logits}=await session.run({rgb:new ort.Tensor('float32',values,[spots.length,3,34,30])})
  console.log(file,Math.round(performance.now()-start),'ms')
  const expected=read(dir+file.split("/").pop())
  const baseline=file==='trial/new'?[]:identify(spots,[])
  const truth=file==='spot' ? read('visual') : []
  const db=read("db").o
  let ranked=0, correct=0, agree=0, extra=0
  const bench={'12256bb7':['迷迭香','云迹','真理','卡达'],'51498abd':['褐果','慕斯','慕斯','陨星']}[file]
  spots.forEach((s,i)=>{
    const row=logits.data.subarray(i*names.length,(i+1)*names.length)
    const name=names[row.indexOf(Math.max(...row))]
    if(name!==expected[i][0][0]){
      const [best,second]=expected[i]
      // A close vote can flip between CUDA and WASM. Report it separately.
      console.log('disagreement',file,i,name,best,second)
      assert.equal(name,second[0])
      assert.ok(best[1]-second[1]<.001)
      assert.ok(Math.max(...row)-row[names.indexOf(best[0])]<.01)
    }
    if (truth.length) {
      const sameTier=names.map((n,j)=>(n==='非干员'||db[n]?.[0]===s.tier)?row[j]:-Infinity)
      if (truth[i].name===names[sameTier.indexOf(Math.max(...sameTier))]) ranked++
      if (truth[i].name===name) correct++
      if (!baseline[i].auto && baseline[i].choices[0]?.name===name) {
        agree++
        if (truth[i].name===name) extra++
      }
    } else if (bench && s.zone==='bench' && name===bench.shift()) correct++
    if(file!=='trial/new' && (!truth.length || truth[i].name!==name))
      console.log(i,truth[i]?.name||'-',baseline[i].auto||baseline[i].choices[0]?.name,expected[i][0])
  })
  if(truth.length) console.log({correct,ranked,agree,extra})
  else if(bench) {
    const devices=file==='12256bb7'?[6,10]:[1,7]
    console.log('bench correct',correct,'/ 4','devices',devices.filter(i=>expected[i][0][0]==='非干员').length,'/ 2')
    // Recolour the device region only. These are stress tests, not real outfits.
    const variants=[]
    for (const i of devices) for (const order of [[1,2,0],[2,0,1],[2,1,0]]) {
      const input=values.slice(i*3060,(i+1)*3060)
      for(let y=14;y<30;y++)for(let x=9;x<22;x++)for(let c=0;c<3;c++)
        input[c*1020+y*30+x]=values[i*3060+order[c]*1020+y*30+x]
      variants.push(...input)
    }
    const n=variants.length/3060
    const {logits:colours}=await session.run({rgb:new ort.Tensor('float32',Float32Array.from(variants),[n,3,34,30])})
    let hits=0
    for(let i=0;i<n;i++){
      const row=colours.data.subarray(i*names.length,(i+1)*names.length)
      if(names[row.indexOf(Math.max(...row))]==='非干员') hits++
    }
    console.log('recoloured',hits,'/',n)
  } else {
    console.log('rejected',expected.flatMap(([first],i)=>first[0]==='非干员'?[i]:[]).join(','))
  }
}
await session.release()
