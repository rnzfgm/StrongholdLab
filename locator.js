import { rankAt } from './rank.js'

// Experimental fusion for the standard 2000 x 1125 preparation view.
// A plate alone cannot distinguish equipment from a friendly operator.
export function combineLocations(px, spots, peaks) {
  const lanes=[137,222,310,406,600]
  const nearLane=y=>lanes.some(row=>Math.abs(row-y)<20)
  function orange(x,y) {
    let strokes=0
    for(let i=5;i<=33;i+=3)for(let j=5;j<=33;j+=3){
      const k=((y+i)*2000+x+j)*4
      if(px[k]>125 && px[k]>1.35*px[k+1] && px[k+1]>px[k+2]) strokes++
    }
    return strokes>=5
  }
  const supports=(x,y)=>peaks.some(([u,v])=>Math.hypot(x*.32+22-u,y*.32+32-v)<12)
  const result=spots.filter(({x,y,tier})=>nearLane(y) &&
    (tier!==6 || orange(x,y) || supports(x,y)))
  for(const [u,v,score] of peaks){
    if(score<.85 || result.some(s=>Math.hypot(s.x*.32+22-u,s.y*.32+32-v)<18))continue
    let best
    for(let x=Math.round((u-22)/.32)-14;x<=(u-22)/.32+14;x+=2)
      for(let y=Math.round((v-32)/.32)-14;y<=(v-32)/.32+14;y+=2){
        if(!nearLane(y)||x<210||x>1510) continue
        const {tier,loss}=rankAt(px,x,y,39)
        if(loss<38 && (!best || loss<best.loss) && (tier!==6 || orange(x,y)))
          best={x,y,tier,loss}
      }
    if(best)result.push(best)
  }
  return result
}
