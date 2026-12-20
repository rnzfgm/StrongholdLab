import sharp from 'sharp'
import * as ort from 'onnxruntime-web/wasm'
import fs from 'node:fs'
const dir='output/hd/'
const read=n=>JSON.parse(fs.readFileSync(dir+n+'.json'))
const cases=read('../../docs/hd-cases'),names=read('labels')
const truth=Object.fromEntries(Object.entries(cases).filter(([,c])=>c.names).map(([id,c])=>[id,c.names.join(' ')]))
ort.env.wasm.numThreads=1;const model=await ort.InferenceSession.create(fs.readFileSync(dir+'faces.onnx'))
const imgs=[]
for(const [i,t] of Object.entries(truth)){
let data=await sharp(dir+cases[i].id+'.jpg').resize(2000,1125,{fit:'fill'}).removeAlpha().raw().toBuffer()
for(let j=0;j<6;j++){
 const im=await sharp(data,{raw:{width:2000,height:1125,channels:3}}).extract({left:Math.round(1742-228*(5.5-j)+49-50),top:877,width:100,height:100}).resize(32,32).raw().toBuffer()
 imgs.push({i,name:t.split(' ')[j],im})
}}
const inp=Float32Array.from(imgs.flatMap(({im})=>[0,1,2].flatMap(c=>Array.from(im).filter((_,j)=>j%3===c).map(x=>x/127.5-1))))
const {logits}=await model.run({rgb:new ort.Tensor('float32',inp,[imgs.length,3,32,32])})
for(const [k,{i,name}] of imgs.entries()){
const row=logits.data.slice(k*names.length,(k+1)*names.length),max=Math.max(...row),n=names[row.indexOf(max)],prob=1/row.reduce((s,v)=>s+Math.exp(v-max),0)
console.log(i,name,n===name?'ok':n,prob.toFixed(2))
}
