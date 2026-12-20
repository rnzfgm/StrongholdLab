import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'msedge'});
try{
  for(const width of [390,1360]){
    const p=await b.newPage({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
    p.setDefaultTimeout(8000);
    await p.goto(process.env.SITE_URL||"http://localhost:4173");
    const base={id:"test",mode:"综合",targets:["精准"],round:5,field:["空弦","截云"],bench:[],
      shop:[{name:"杰克",cost:2}],layers:{},past:[],known:[],gear:[],limit:2,capacity:10,elite:[],
      keep:[],lock:["空弦","截云"],allowSales:false,prices:{},gold:5,upgrade:10,refreshes:1,frozen:false};
    const open=async state=>{
      await p.evaluate(s=>localStorage.setItem("terminal.v1",JSON.stringify([s])),state);
      await p.reload();
      await p.getByText("第 5 回合 · 综合").first().click();
    };
    const verify=async kind=>{
      const el=p.locator(".operation[data-action="+kind+"]");
      await el.waitFor();
      assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
      console.log(width,kind,await el.locator(".op-title").innerText());
    };
    await open(base);
    await verify("roll");
    await p.locator(".op-foot button").click();
    await p.locator(".op-edit").getByLabel("升本费用").fill("2");
    await verify("upgrade");
    await p.locator(".operation").screenshot({path:"output/playwright/op"+width+".png"});
    await p.locator(".op-edit select").selectOption("true");
    await p.locator(".op-edit").getByLabel("已达Ⅵ级").check();
    await verify("hold");
    await open({...base,gold:1,shop:[{name:"雪猎",cost:3}]});
    await verify("freeze");
    await p.locator(".operation").screenshot({path:"output/playwright/freeze"+width+".png"});
    await open({...base,bench:["空弦"],shop:[{name:"空弦",cost:3}]});
    await verify("buy");
    await open({...base,allowSales:true,gold:2,bench:["杰克"],shop:[{name:"雪猎",cost:3}]});
    await verify("buy");
    assert.match(await p.locator(".operation").innerText(),/待机的杰克/);
    await open({...base,gear:["简易通讯机"],shop:[{name:"精准狙击镜",cost:2}],refreshes:0,refreshPrice:1});
    await verify("equip");
    assert.equal(await p.locator(".gear-line").count(),2);
    assert.match(await p.locator(".loadout").innerText(),/空弦/);
    await p.locator(".result").screenshot({path:"output/playwright/gear"+width+".png"});
    await p.locator(".loadout-head button").click();
    await p.close();
  }
} finally {await b.close()}
