import * as ort from "onnxruntime-web/wasm";
import labels from "./sprite-labels.json";
import portraits from "./portraits.onnx?url";
import classifier from "./sprites.onnx?url";
import locator from "./locator.onnx?url";
import { combineLocations } from "./locator";
import { cropSpots } from "./badges";

const sessions = new Map();
function load(url) {
  if (!sessions.has(url)) {
    const pending = fetch(url)
      .then(response => {
        if (!response.ok) throw Error(response.statusText);
        return response.arrayBuffer();
      })
      .then(bytes => ort.InferenceSession.create(new Uint8Array(bytes)))
      .catch(error => {
        sessions.delete(url);
        console.warn("Optional sprite model unavailable", error);
        return null;
      });
    sessions.set(url, pending);
  }
  return sessions.get(url);
}

export function warmSprites() {
  return Promise.all([load(classifier), load(locator)]);
}

async function predict(session, images, width, height, key) {
  const n = width * height;
  const input = new Float32Array(images.length * 3 * n);
  images.forEach((rgba, i) => {
    for (let c = 0; c < 3; c++)
      for (let j = 0; j < n; j++)
        input[(i * 3 + c) * n + j] = rgba[j * 4 + c] / 127.5 - 1;
  });
  const rgb = new ort.Tensor("float32", input, [images.length, 3, height, width]);
  try {
    const output = (await session.run({ rgb }))[key];
    try { return output.data.slice(); } finally { output.dispose(); }
  } finally { rgb.dispose(); }
}

async function locate(session, ctx, px, spots) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 360;
  const g = canvas.getContext("2d");
  g.drawImage(ctx.canvas, 0, 0, 640, 360);
  const map = await predict(session, [g.getImageData(0,0,640,360).data], 640, 360, "centres");
  const peaks = [];
  for (let i = 0; i < map.length; i++) {
    const x = (i % 320) * 2, y = Math.floor(i / 320) * 2;
    if (map[i] >= .25 && x >= 58 && x <= 580 && y >= 67 && y <= 246)
      peaks.push([x,y,map[i]]);
  }
  const selected = [];
  for (const p of peaks.sort((a,b) => b[2]-a[2])) {
    if (!selected.some(q => Math.hypot(q[0]-p[0],q[1]-p[1]) < 18)) selected.push(p);
    if (selected.length >= 40) break;
  }
  const merged = combineLocations(px, spots, selected);
  const added = merged.filter(p => !p.sample).slice(0, 26 - spots.length);
  return merged.filter(p => p.sample).concat(
    cropSpots(ctx, px, false, true, added).map(p => ({...p, supplemental:true})));
}

export async function enhance(ctx, px, initial, standardLow) {
  let spots = initial;
  if (!spots.length) return spots;
  const classification = load(classifier);
  if (standardLow) {
    try {
      const model = await load(locator);
      if (model) spots = await locate(model, ctx, px, spots);
    } catch (e) { console.warn("Locator failed", e); }
  }
  const model = await classification;
  if (!model || !spots.length) return spots;
  const logits = await predict(model, spots.map(p=>p.sample), 30, 34, "logits");
  if (logits.length !== spots.length * labels.length) return spots;
  function classify(values,i) {
    const row = values.subarray(i*labels.length,(i+1)*labels.length);
    const max = Math.max(...row);
    const probability = 1 / row.reduce((sum,v)=>sum+Math.exp(v-max),0);
    return {name:labels[row.indexOf(max)],probability};
  }
  const results=spots.map((p,i)=>({...p,prediction:classify(logits,i)}));
  // Recheck only borderline identities, without downloading a second network.
  const borderline=results.filter(({prediction:p})=>
    p.name!=="非干员" && p.probability>=.45 && p.probability<.7);
  if (borderline.length) {
    const flipped=borderline.map(({sample})=>{
      const out=new Uint8Array(sample.length);
      for(let i=0;i<sample.length;i+=4){
        const j=i+4*(29-2*((i/4)%30));
        for(let c=0;c<4;c++)out[j+c]=sample[i+c];
      }
      return out;
    });
    const retry=await predict(model,flipped,30,34,"logits");
    borderline.forEach(({prediction:p},i)=>{
      const mirror=classify(retry,i);
      if (mirror.name===p.name) p.probability=(p.probability+mirror.probability)/2;
    });
  }
  return results;
}

// Shop art and deployed sprites have different crops and label sets.
export async function readFaces(ctx,slots) {
  const net=await load(portraits);
  if(!net)return [];
  const c=document.createElement("canvas");
  c.width=c.height=32;
  const g=c.getContext("2d",{willReadFrequently:true});
  const images=slots.map(({x,y,size})=>{
    g.drawImage(ctx.canvas,x-size/2,y-size/2,size,size,0,0,32,32);
    return g.getImageData(0,0,32,32).data;
  });
  const values=await predict(net,images,32,32,"logits");
  return slots.map((_,i)=>{
    const row=values.subarray(i*labels.length,(i+1)*labels.length);
    const max=Math.max(...row);
    const index=row.indexOf(max);
    return {name:index<labels.length-1?labels[index]:null,
      confidence:1/row.reduce((sum,v)=>sum+Math.exp(v-max),0)};
  });
}
