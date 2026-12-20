import icons from "./gear-icons.json" with {type:"json"};
import { rankAt } from "./rank.js";
const bank=Object.entries(icons).map(([name,[tier,bytes]])=>({
  name,tier,points:Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))
}));

function match(px,x,y,tier){
  return bank.filter(item=>item.tier===tier).map(({name,points})=>{
    let loss=Infinity;
    for(const scale of [3.5,4,4.5,5]){
      for(let u=x+30;u<=x+60;u+=3) for(let v=y+78;v<=y+119;v+=3){
        let error=0;
        for(let i=0;i<points.length;i+=5){
          const j=4*(2000*(v+Math.round((points[i+1]-11.5)*scale))+u+Math.round((points[i]-11.5)*scale));
          error+=Math.min(255,Math.abs(px[j]-points[i+2])+Math.abs(px[j+1]-points[i+3])+Math.abs(px[j+2]-points[i+4]));
        }
        loss=Math.min(loss,error*5/(3*points.length));
      }
    }
    return {name,loss};
  }).sort((a,b)=>a.loss-b.loss);
}
export function inventory(px){
  const hits=[];
  // In the normalized preparation view, equipment plates form a row
  // between field and bench. Require a clear icon match as well.
  for(let y=482;y<515;y+=2) for(let x=680;x<1360;x+=2){
    const {loss,tier}=rankAt(px,x,y,39);
    if(loss<32)hits.push({x,y,loss,tier});
  }
  const slots=[];
  const tested=[];
  for(const p of hits.sort((a,b)=>a.loss-b.loss)){
    if(slots.some(q=>Math.abs(q.x-p.x)<74))continue;
    if(tested.some(q=>q.tier===p.tier&&Math.abs(q.x-p.x)<32))continue;
    tested.push(p);
    p.matches=match(px,p.x+19,p.y+19,p.tier).slice(0,3);
    const [first,second]=p.matches;
    if(first?.loss<=25 && (second?.loss??100)-first.loss>=10)slots.push(p);
    if(slots.length===5)break;
  }
  return slots.sort((a,b)=>a.x-b.x).map(p=>p.matches[0].name);
}
