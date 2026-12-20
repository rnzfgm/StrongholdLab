import {combineLocations} from './locator.js'
import sharp from 'sharp'
import fs from 'node:fs'
import * as ort from 'onnxruntime-web/wasm'
const dir='output/trial/locator2/'
ort.env.wasm.numThreads=1
const net=await ort.InferenceSession.create(fs.readFileSync(dir+'locator.onnx'),{executionProviders:['wasm']})
const read=f=>JSON.parse(fs.readFileSync('output/'+f+'.json'))
const original=read('spot')
const tests=[]
for(const [id,l,r] of [['2d1178c4',0,5],['06e7f3fb',5,22],['4b3fce3d',22,32],['12256bb7'],['51498abd']]){
  const jpg=l===undefined
  const file=process.env.SAMPLE_DIR+'/mirasim-att-'+id+(jpg?'.jpg':'.png')
  const image=sharp(file)
  if(jpg){
    const {width,height}=await image.metadata()
    const window=id==='12256bb7'
    image.extract({left:Math.round(width*.1),width:Math.round(width*.8),top:window?Math.round(height*.021):0,height:window?Math.round(height*.95):height})
  }
  const skip=id==='12256bb7'?[6,10]:[1,7]
  const spots=jpg?read(id).filter((s,i)=>!skip.includes(i)):original.slice(l,r)
  tests.push([id,image,spots.map(s=>[s.x*.32+22,s.y*.32+32])])
}
const line=(y,...xs)=>xs.map(x=>[x,y])
for(const [sec,points] of [
  [56,[...line(78,237,271),...line(107,235,270),...line(137,232,268),...line(199,426,466)]],
  [379,[[270,78],[372,78],...line(107,270,305,375),...line(137,232,268,305),...line(199,102,143,224,466)]],
  [339,[[270,78],[372,78],[270,107],[305,107],...line(137,232,268,305),...line(199,102,143,224,385,426,466)]],
  [96,[...line(78,237,271),...line(107,235,270),...line(137,232,268),...line(199,102,143,264,305,345,385,426,466)]]
])tests.push([sec,sharp('output/trial/maps/BV1hSU7zkExT-'+sec+'.png'),points.map(([x,y])=>[x+16,y+26])])
for(const [sec,objects] of [[15154,[[444,229],[481,229]]],[12240,[[322,229],[402,229]]]]){
  tests.push([sec,sharp('output/trial/maps/BV1VhUnzpEi6-'+sec+'.png'),[],objects])
}
for(const [id,image,truth,objects] of tests){
  const rgb=await image.resize(640,360,{fit:'fill'}).removeAlpha().raw().toBuffer()
  const n=640*360
  const input=new Float32Array(3*n)
  for(let i=0;i<n;i++)for(let c=0;c<3;c++)input[c*n+i]=rgb[i*3+c]/127.5-1
  const start=performance.now()
  const {centres}=await net.run({rgb:new ort.Tensor('float32',input,[1,3,360,640])})
  const raw=[]
  centres.data.forEach((v,i)=>{
    const x=i%320*2,y=Math.floor(i/320)*2
    if(v<.25||x<58||x>580||y<67||y>246)return
    if(typeof id==='number'&&!objects&&x>505&&y>138)return
    if(id===56 && x<233)return
    raw.push([x,y,v])
  })
  const picks=[]
  const dist=([x,y],[a,b])=>Math.hypot(x-a,y-b)
  for(const p of raw.sort((a,b)=>b[2]-a[2]))if(!picks.some(q=>dist(p,q)<18))picks.push(p)
  const evaluate=list=>{
  const miss=truth.slice(),extra=[]
  for(const p of list){
    miss.sort((a,b)=>dist(a,p)-dist(b,p))
    if(miss.length&&dist(miss[0],p)<12)miss.shift()
    else extra.push(p.slice(0,2))
  }
  return [truth.length-miss.length, extra.length]
  }
  if(objects){
    console.log('device checks',id,objects.map(p=>picks.some(q=>dist(p,q)<12)))
    continue
  }
  const spots=read('trial/new').filter(p=>p.file==='BV1hSU7zkExT-'+id+'.png' && (id!==56||p.x*.32+22>=233))
  const legacy=typeof id==='number'
    ?spots.map(s=>[s.x*.32+22,s.y*.32+32])
    :null
  console.log(id,Math.round(performance.now()-start),'ms',truth.length,'targets, [hits, extras]',evaluate(picks))
  if(legacy){
    // Use rank plate positions first, then add strong heatmap peaks outside existing boxes.
    const px=await sharp(rgb,{raw:{width:640,height:360,channels:3}}).resize(2000,1125).ensureAlpha().raw().toBuffer()
    const combined=combineLocations(px,spots,picks).map(s=>[s.x*.32+22,s.y*.32+32])
    console.log('raw plates',evaluate(legacy),'union',evaluate(combined))
  }
}
await net.release()
