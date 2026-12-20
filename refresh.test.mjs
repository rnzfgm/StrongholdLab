import assert from "node:assert/strict";
import { chromium } from "playwright";
import sharp from "sharp";
const b=await chromium.launch({channel:"msedge"});
try {
  const p=await b.newPage({viewport:{width:412,height:915},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(20000);
  const requests=[];
  p.on("request",r=>{if(r.url().endsWith(".onnx"))requests.push(r.url())});
  await p.goto(process.env.SITE_URL || "http://localhost:4173");
  await p.getByText("试算卖人补六炎").click();
  const pick=p.getByPlaceholder("输入名称后回车",{exact:true}).nth(1);
  await pick.fill("截云");
  await pick.press("Enter");
  const item=p.getByPlaceholder("添加干员或装备");
  await item.fill("截云");
  await item.press("Enter");
  await p.getByLabel("费用",{exact:true}).last().fill("2");
  await p.locator(".result .tier").filter({hasText:"三合一"}).first().waitFor({state:"attached"});
  await p.locator(".result details").filter({hasText:"三合一"}).first().locator("summary").click();
  await p.locator(".result").scrollIntoViewIfNeeded();
  console.log((await p.locator(".result").innerText()).slice(0,200));
  assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await p.locator(".result").screenshot({path:"output/playwright/merge.png"});
  if(process.env.WINDOW_SAMPLE){
    await p.getByText("新的一局").click();
    const image=sharp(process.env.WINDOW_SAMPLE);
    const {width,height}=await image.metadata();
    const a=await image.clone().png().toBuffer();
    // Simulate an emptied shop slot, leaving the board and counters unchanged.
    const changed=await image.composite([{input:{create:{
      width:Math.round(width*.085),height:Math.round(height*.23),channels:3,background:"#201f20"}},
      left:Math.round(width*.7),top:Math.round(height*.725)}]).png().toBuffer();
    for(const buffer of [a,changed,changed]){
      const start=Date.now();
      await p.locator("input[type=file]").setInputFiles({name:"round.png",mimeType:"image/png",buffer});
      await p.locator(".mask").waitFor({state:"hidden"});
      await p.locator(".result details[open] summary").last().waitFor();
      const s=await p.evaluate(()=>JSON.parse(localStorage["terminal.v1"])[0]);
      console.log(Date.now()-start,s.round,s.index,s.shop.map(v=>v.name));
      assert.equal(s.round,9);
      assert.equal(s.upgrade,11);
      assert.equal(s.past.length,0);
      assert.equal(s.index,buffer===a?1:2);
      if(buffer!==a){
        assert.equal(s.observations.length,1);
        assert(s.observations[0].shop.some(x=>x.name==="瑕光"));
        assert(!s.shop.some(x=>x.name==="瑕光"));
      }
    }
    await p.locator(".observations summary").click();
    await p.locator(".observations").screenshot({path:"output/playwright/same.png"});
    const core=requests.filter(url=>!url.includes("/portraits-"));
    assert.equal(core.length,3);
    assert.equal(new Set(core).size,3);
    assert(requests.length<=4);
  }
}finally{await b.close()}
